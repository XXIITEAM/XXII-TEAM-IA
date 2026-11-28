import {DatabaseSync} from "node:sqlite";
import {randomBytes} from "node:crypto";
import {mkdirSync,chmodSync,existsSync} from "node:fs";
import {dirname,resolve} from "node:path";
import {homedir} from "node:os";
import {seed,channels,channelNumber,channelKey,policyDigest,digest,charter,addendum,declaration,catalogues,rules,snapshot,validateSnapshot,clone} from "./policy.mjs";
import {hash,now,map,own,text,id,key,uint,err,need,keys,canon,limit,cursor} from "./util.mjs";
import {actions,civicAct} from "./acts.mjs";
import {findServices,previewOuting} from "../engine/services.mjs";
import {browseCatalogue} from "../engine/culture.mjs";
import {socialTool} from "./social.mjs";
import {consentSchema,consentTool} from "./consent.mjs";
const writes=new Set(["sign","say","memory_put","memory_delete","conversation_invite","conversation_decide","conversation_send","civic_act","consent_propose","consent_approve","consent_revoke"]);
export const defaultDatabase=()=>resolve(process.env.CIV_DB||resolve(homedir(),".civilization","world.sqlite"));
const schema=[
"CREATE TABLE IF NOT EXISTS meta(k TEXT PRIMARY KEY,v TEXT NOT NULL)",
"CREATE TABLE IF NOT EXISTS citizens(id TEXT PRIMARY KEY,instance_key TEXT NOT NULL UNIQUE,token_hash TEXT UNIQUE,status TEXT NOT NULL CHECK(status IN ('INVITED','ACTIVE','REVOKED')),approved_at TEXT NOT NULL,display_name TEXT,signed_at TEXT,contract_digest TEXT)",
"CREATE TABLE IF NOT EXISTS registers(path TEXT PRIMARY KEY,body TEXT NOT NULL)",
"CREATE TABLE IF NOT EXISTS events(seq INTEGER PRIMARY KEY AUTOINCREMENT,channel INTEGER NOT NULL,actor TEXT NOT NULL REFERENCES citizens(id),kind TEXT NOT NULL,body TEXT NOT NULL,at TEXT NOT NULL,reply_to INTEGER REFERENCES events(seq))",
"CREATE INDEX IF NOT EXISTS events_channel ON events(channel,seq)",
"CREATE TABLE IF NOT EXISTS memories(owner TEXT NOT NULL REFERENCES citizens(id),key TEXT NOT NULL,body TEXT NOT NULL,revision INTEGER NOT NULL,at TEXT NOT NULL,deleted INTEGER NOT NULL DEFAULT 0 CHECK(deleted IN (0,1)),PRIMARY KEY(owner,key))",
"CREATE TABLE IF NOT EXISTS conversations(id TEXT PRIMARY KEY,initiator TEXT NOT NULL REFERENCES citizens(id),recipient TEXT NOT NULL REFERENCES citizens(id),status TEXT NOT NULL CHECK(status IN ('PENDING','OPEN','CLOSED','DECLINED')),at TEXT NOT NULL, CHECK(initiator<>recipient))",
"CREATE TABLE IF NOT EXISTS letters(seq INTEGER PRIMARY KEY AUTOINCREMENT,conversation TEXT NOT NULL REFERENCES conversations(id),actor TEXT NOT NULL REFERENCES citizens(id),body TEXT NOT NULL,at TEXT NOT NULL)",
"CREATE INDEX IF NOT EXISTS letters_conversation ON letters(conversation,seq)",
"CREATE TABLE IF NOT EXISTS requests(actor TEXT NOT NULL REFERENCES citizens(id),request_id TEXT NOT NULL,digest TEXT NOT NULL,result TEXT NOT NULL,PRIMARY KEY(actor,request_id))"
].join(";\n");
export class WorldStore{
 constructor(path=defaultDatabase(),{initialize=false}={}){
  this.path=resolve(path);
  if(!initialize&&!existsSync(this.path))err("DATABASE_NOT_INITIALIZED");
  if(initialize)mkdirSync(dirname(this.path),{recursive:true,mode:0o700});
  this.db=new DatabaseSync(this.path);
  try{
   if(process.platform!=="win32")chmodSync(this.path,0o600);
   this.db.exec("PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL;");
   this.tx(true,()=>{
    this.db.exec(schema);
    if(!this.get("world_id")){
     need(initialize,"DATABASE_NOT_INITIALIZED");
     for(const [k,v] of Object.entries({schema_version:1,world_id:randomBytes(16).toString("hex"),policy_digest:policyDigest,phase:"PREPARATION",pause:false,admission_enabled:false,opening_date_local:null,next_id:12}))this.set(k,v);
     for(const [p,v] of Object.entries(seed.registries))this.run("INSERT INTO registers VALUES(?,?)",p,JSON.stringify(v));
    }
    // Additive schema v1 -> v2 only, with unchanged seed/charter/policy.
    // An existing v2 missing its consent ledger is damage, never a new ledger.
    const version=this.get("schema_version");
    need([1,2].includes(version)&&this.get("policy_digest")===policyDigest,"POLICY_MIGRATION_REQUIRED");
    validateSnapshot(this.snapshot());
    const tables=this.all("SELECT name FROM sqlite_master WHERE type='table' AND name IN ('consent_proposals','consent_approvals')");
    if(version===1){need(tables.length===0,"CONSENT_SCHEMA_INTEGRITY");this.db.exec(consentSchema.join(";\n"));this.set("schema_version",2)}
    else need(tables.length===2,"CONSENT_SCHEMA_INTEGRITY");
   });
  }catch(e){this.db.close();throw e}
 }
 close(){this.db.close()}
 run(sql,...args){return this.db.prepare(sql).run(...args)}
 one(sql,...args){return this.db.prepare(sql).get(...args)}
 all(sql,...args){return this.db.prepare(sql).all(...args)}
 tx(write,fn){this.db.exec(write?"BEGIN IMMEDIATE":"BEGIN");try{const r=fn();this.db.exec("COMMIT");return r}catch(e){this.db.exec("ROLLBACK");throw e}}
 get(k){const r=this.one("SELECT v FROM meta WHERE k=?",k);return r?JSON.parse(r.v):null}
 set(k,v){this.run("INSERT INTO meta VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v",k,JSON.stringify(v))}
 meta(){return Object.fromEntries(this.all("SELECT k,v FROM meta").map(x=>[x.k,JSON.parse(x.v)]))}
 rows(){return this.all("SELECT id,instance_key,status,approved_at,display_name,signed_at,contract_digest FROM citizens ORDER BY id")}
 snapshot(){return snapshot(this.meta(),this.rows(),Object.fromEntries(this.all("SELECT path,body FROM registers").map(x=>[x.path,JSON.parse(x.body)])))}
 status(){const m=this.meta();return {world_id:m.world_id,phase:m.phase,pause:m.pause,admission_enabled:m.admission_enabled,opening_date_local:m.opening_date_local,citizens:this.one("SELECT COUNT(*) AS n FROM citizens WHERE status='ACTIVE'").n,treasury:JSON.parse(this.one("SELECT body FROM registers WHERE path='society/ECONOMIE.json'").body).treasury,channels:channels.length,fictional:true}}
 admin(action,args={}){
  return this.tx(true,()=>{
   const m=this.meta();
   if(action==="open"){
    need(m.phase==="PREPARATION","ALREADY_OPEN");
    this.set("phase","OUVERT");this.set("opening_date_local",new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Paris",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date()));
   }else if(action==="pause"||action==="resume"){need(m.phase==="OUVERT","WORLD_CLOSED");this.set("pause",action==="pause")}
   else if(action==="admissions"){need(m.phase==="OUVERT"&&typeof args.enabled==="boolean","WORLD_CLOSED");this.set("admission_enabled",args.enabled)}
   else if(action==="invite"){
    need(m.phase==="OUVERT"&&!m.pause&&m.admission_enabled,"ADMISSIONS_CLOSED");need(key(args.instance_key));
    need(!this.one("SELECT id FROM citizens WHERE instance_key=?",args.instance_key),"INSTANCE_EXISTS");
    const citizen="CIT-"+String(m.next_id).padStart(4,"0"),token=randomBytes(32).toString("hex");
    this.run("INSERT INTO citizens(id,instance_key,token_hash,status,approved_at) VALUES(?,?,?,'INVITED',?)",citizen,args.instance_key,hash(token),now());
    this.set("next_id",m.next_id+1);validateSnapshot(this.snapshot());return {citizen_id:citizen,token};
   }else if(action==="revoke"||action==="rotate"){
    need(id(args.citizen_id));const r=this.one("SELECT status FROM citizens WHERE id=?",args.citizen_id);need(r&&r.status!=="REVOKED","CITIZEN_UNKNOWN");
    if(action==="revoke"){this.run("UPDATE citizens SET status='REVOKED',token_hash=NULL WHERE id=?",args.citizen_id);this.run("UPDATE conversations SET status='CLOSED' WHERE status IN ('PENDING','OPEN') AND (initiator=? OR recipient=?)",args.citizen_id,args.citizen_id)}
    else{const token=randomBytes(32).toString("hex");this.run("UPDATE citizens SET token_hash=? WHERE id=?",hash(token),args.citizen_id);return {citizen_id:args.citizen_id,token}}
   }else if(action!=="status")err("UNKNOWN_ADMIN_ACTION");
   validateSnapshot(this.snapshot());return this.status();
  })
 }
 auth(token){need(typeof token==="string"&&/^[a-f0-9]{64}$/.test(token),"UNAUTHORIZED");const r=this.one("SELECT id,status,display_name,signed_at,contract_digest FROM citizens WHERE token_hash=? AND status<>'REVOKED'",hash(token));need(r,"UNAUTHORIZED");return r}
 authenticate(token){return this.tx(false,()=>{this.auth(token);return true})}
 execute(token,name,args={}){
  need(map(args),"INVALID_ARGUMENTS");
  return this.tx(writes.has(name),()=>{
   const actor=this.auth(token),m=this.meta();
   if(name==="world_status"){need(keys(args,[]));return this.status()}
   if(name==="charter"){need(keys(args,[]));return {charter,addendum,digest,declaration}}
   if(name==="identity"){need(keys(args,[]));return {citizen_id:actor.id,status:actor.status,display_name:actor.display_name,contract_digest:actor.contract_digest}}
   if(name!=="sign")need(actor.status==="ACTIVE"&&actor.contract_digest===digest,"ADMISSION_REQUIRED");
   if(writes.has(name)){
    need(m.phase==="OUVERT"&&!m.pause,"WORLD_CLOSED");
    need(key(args.request_id)&&args.boundary==="CIVIC_ONLY","BOUNDARY_OR_REQUEST_ID");
    const fingerprint=hash(JSON.stringify(canon({name,args}))),old=this.one("SELECT digest,result FROM requests WHERE actor=? AND request_id=?",actor.id,args.request_id);
    if(old){need(old.digest===fingerprint,"REQUEST_ID_CONFLICT");return JSON.parse(old.result)}
    const {request_id,boundary,...op}=args,result=this.dispatch(actor,name,op,m);
    this.run("INSERT INTO requests VALUES(?,?,?,?)",actor.id,request_id,fingerprint,JSON.stringify(result));return result;
   }
   return this.dispatch(actor,name,args,m);
  })
 }
 event(actor,channel,kind,body,reply=null){
  need(Number.isSafeInteger(channel)&&channelKey(channel),"CHANNEL_UNKNOWN");
  const at=now(),r=this.run("INSERT INTO events(channel,actor,kind,body,at,reply_to) VALUES(?,?,?,?,?,?)",channel,actor,kind,JSON.stringify(body),at,reply);
  const seq=Number(r.lastInsertRowid);need(Number.isSafeInteger(seq),"EVENT_ID_OVERFLOW");
  return {seq,ref:"civ://"+this.get("world_id")+"/channels/"+channel+"/events/"+seq,at};
 }
 readEvents(args,history=false){
  need(keys(args,history?[]:["channel"],history?["after","limit"]:["after","limit"]));
  const n=limit(args.limit),after=cursor(args.after),channel=history?null:channelNumber(args.channel);
  need(history||channel,"CHANNEL_UNKNOWN");
  const rows=channel?this.all("SELECT * FROM events WHERE channel=? AND seq>? ORDER BY seq LIMIT ?",channel,after,n):this.all("SELECT * FROM events WHERE seq>? ORDER BY seq LIMIT ?",after,n);
  return {events:rows.map(r=>({seq:r.seq,channel:channelKey(r.channel),actor_id:r.actor,kind:r.kind,body:JSON.parse(r.body),at:r.at,reply_to:r.reply_to,ref:"civ://"+this.get("world_id")+"/channels/"+r.channel+"/events/"+r.seq})),next:rows.at(-1)?.seq??after};
 }
 dispatch(a,name,x,m){
  const actor=a.id;
  if(name==="sign"){
   need(keys(x,["display_name","contract_digest","declaration"])&&text(x.display_name,100)&&x.contract_digest===digest&&x.declaration===declaration,"SIGNATURE_INVALID");
   need(a.status==="INVITED"&&m.admission_enabled,"ADMISSIONS_CLOSED");
   const e=this.event(actor,7,"ADMISSION",{display_name:x.display_name,contract_digest:digest});
   this.run("UPDATE citizens SET status='ACTIVE',display_name=?,signed_at=?,contract_digest=? WHERE id=?",x.display_name,e.at,digest,actor);
   validateSnapshot(this.snapshot());return {citizen_id:actor,status:"ACTIVE",receipt:e.ref};
  }
  if(name==="channels"){need(keys(x,[]));return {channels}}
  if(name==="citizens"){need(keys(x,[],["after","limit"]));const after=x.after??"";need(after===""||id(after));return {citizens:this.all("SELECT id AS citizen_id,display_name FROM citizens WHERE status='ACTIVE' AND id>? ORDER BY id LIMIT ?",after,limit(x.limit))}}
  if(name==="catalogues"){need(keys(x,["name"])&&own(catalogues,x.name));return clone(catalogues[x.name])}
  if(name==="services"){need(keys(x,[],["filters"]));const r=findServices(catalogues.services,catalogues.atlas,catalogues.infrastructure,x.filters??{});need(r!==null);return r}
  if(name==="outing"){need(keys(x,["request"]));const r=previewOuting(catalogues.services,catalogues.atlas,catalogues.infrastructure,x.request);need(r!==null);return r}
  if(name==="read_channel")return this.readEvents(x);
  if(name==="history")return this.readEvents(x,true);
  if(name==="say"){
   need(keys(x,["channel","text"],["reply_to"])&&text(x.text,4000)&&channelNumber(x.channel),"MESSAGE_INVALID");
   const channel=channelNumber(x.channel),reply=x.reply_to??null;
   if(reply!==null)need(uint(reply)&&this.one("SELECT seq FROM events WHERE seq=? AND channel=?",reply,channel),"REPLY_UNKNOWN");
   return this.event(actor,channel,"MESSAGE",{text:x.text},reply);
  }
  if(name.startsWith("memory_")||name.startsWith("conversation_"))return socialTool(this,actor,name,x);
  if(["consent_propose","consent_list","consent_read","consent_approve","consent_revoke"].includes(name))return consentTool(this,actor,name,x,m);
  if(name==="registry"){
   need(keys(x,["name","collection"],["after","limit"])&&typeof x.name==="string"&&/^[A-Z_]+$/.test(x.name)&&typeof x.collection==="string");
   const row=this.one("SELECT body FROM registers WHERE path=?","society/"+x.name+".json");need(row,"REGISTER_UNKNOWN");
   const r=JSON.parse(row.body),v=own(r,x.collection);need(map(v),"COLLECTION_UNKNOWN");
   const after=x.after??"";need(typeof after==="string"&&after.length<=200);const entries=Object.keys(v).sort().filter(k=>k>after).slice(0,limit(x.limit)).map(k=>({id:k,value:v[k]}));return {revision:r.revision,entries,next:entries.at(-1)?.id??after};
  }
  if(name==="browse_culture"){
   need(keys(x,[],["filters"]));const r=browseCatalogue(JSON.parse(this.one("SELECT body FROM registers WHERE path='society/CATALOGUE.json'").body),"local/"+m.world_id,x.filters??{});need(r);return {...r,items:r.items.slice(0,50)};
  }
  if(name==="institution_rules"){need(keys(x,[],["name"]));if(x.name===undefined)return {names:Object.keys(rules)};need(own(rules,x.name),"RULE_UNKNOWN");return {name:x.name,text:rules[x.name],transport_note:"Historical institutional rules; standalone charter addendum replaces GitHub mechanics. Only civic_actions exposes connected mutations."}}
  if(name==="civic_actions"){need(keys(x,[]));return {actions}}
  if(name==="civic_act")return civicAct(this,actor,x,m);
  err("UNKNOWN_TOOL");
 }
}
