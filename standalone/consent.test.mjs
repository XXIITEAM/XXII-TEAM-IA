import {mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join,resolve} from "node:path";
import {fileURLToPath} from "node:url";
import {once} from "node:events";
import {Worker} from "node:worker_threads";
import {WorldStore} from "./store.mjs";
import {createMcpServer} from "./server.mjs";
import {digest,declaration,catalogues} from "./policy.mjs";
import {hash,canon} from "./util.mjs";
import {replayProduction} from "../engine/production.mjs";

export const cases=[];
let counter=0;
const w=(x={},request_id="consent-test-"+(++counter))=>({...x,request_id,boundary:"CIVIC_ONLY"});
const denied=(fn,code)=>{try{fn();return false}catch(e){return e.code===code}};
const check=(v,why)=>{if(!v)throw Error(why)};
const withTime=(t,fn)=>{const saved=Date.now;try{Date.now=()=>t;return fn()}finally{Date.now=saved}};
async function fixture(name,fn){
 const dir=mkdtempSync(join(tmpdir(),"civ-consent-")),path=join(dir,"world.sqlite");
 let s;
 try{
  s=new WorldStore(path,{initialize:true});s.admin("open");s.admin("admissions",{enabled:true});
  const citizens=["a","b","c"].map(instance_key=>s.admin("invite",{instance_key}));
  const [A,B,C]=citizens;
  for(const a of citizens)s.execute(a.token,"sign",w({display_name:a.citizen_id,contract_digest:digest,declaration}));
  const f={path,A,B,C,
   call:(a,name,x={})=>s.execute(a.token,name,x),
   write:(a,name,x={},req)=>s.execute(a.token,name,w(x,req)),
   act:(a,domain,action,extra={},req)=>s.execute(a.token,"civic_act",w({domain,action,...extra},req)),
   get s(){return s},
   restart(){s.close();s=new WorldStore(path)}
  };
  f.gift=(label="GIFT",sku="ARGILE",to=B)=>({kind:"GIFT",id:"PROD-"+label,sku,recipient_id:to.citizen_id});
  f.propose=(action=f.gift(),from=A,seconds=600)=>f.write(from,"consent_propose",{domain:"production",action,expires_in_seconds:seconds});
  f.read=(p,a=A)=>f.call(a,"consent_read",{consent_id:p.consent_id});
  f.terms=p=>({consent_id:p.consent_id,terms_digest:p.terms_digest});
  f.approve=(p,a,req)=>f.write(a,"consent_approve",f.terms(p),req);
  f.revoke=(p,a)=>f.write(a,"consent_revoke",f.terms(p));
  f.ready=(action=f.gift(),from=A,to=B)=>{const p=f.propose(action,from);f.approve(p,from);return f.approve(p,to)};
  f.harvest=(a=A,label="STOCK",sku="ARGILE")=>f.act(a,"production",{kind:"HARVEST",id:"PROD-"+label,sku});
  f.execute=(p,action=p.terms.action,a=A,req)=>f.act(a,"production",action,{terms:f.terms(p)},req);
  f.events=()=>s.all("SELECT seq,channel,actor,kind,body FROM events ORDER BY seq");
  f.stocks=()=>{const r=s.snapshot().registries,z=replayProduction(r["society/PRODUCTION.json"],r["society/ECONOMIE.json"],catalogues.production,"local/"+s.meta().world_id);check(z.ok,"stock replay");return z.stocks};
  f.qty=(a,sku="ARGILE")=>f.stocks()[a.citizen_id]?.[sku]??0;
  f.state=()=>JSON.stringify({events:f.events(),registries:s.snapshot().registries,requests:s.all("SELECT actor,request_id,digest,result FROM requests ORDER BY actor,request_id")});
  const pass=await fn(f);cases.push({name,pass:pass===true});
 }catch(e){cases.push({name,pass:false,error:e.code??String(e),details:e.details})}
 finally{s?.close();rmSync(dir,{recursive:true,force:true})}
}
async function race(f,operations){
 const workers=operations.map(op=>new Worker(new URL("race-worker.mjs",import.meta.url),{workerData:{path:f.path,token:op.a.token,name:op.name,args:w(op.args)}}));
 try{
  const ready=await Promise.all(workers.map(v=>once(v,"message")));
  check(ready.every(([v])=>v.ready),"workers not ready");
  const pending=workers.map(v=>once(v,"message"));workers.forEach(v=>v.postMessage("go"));
  return (await Promise.all(pending)).map(([v])=>v);
 }finally{await Promise.all(workers.map(v=>v.terminate()))}
}
await fixture("proposal alone is not consent, not public and not a stock reservation",f=>{
 f.harvest();const before=f.events().length,p=f.propose();
 return p.status==="PENDING"&&p.approvals.length===0&&f.qty(f.A)===2&&f.qty(f.B)===0&&
  f.events().length===before&&denied(()=>f.execute(p),"CONSENT_REQUIRED")&&f.read(p).status==="PENDING"&&
  f.call(f.C,"consent_list").consents.length===0&&
  denied(()=>f.read(p,f.C),"CONSENT_UNKNOWN");
});
await fixture("exact immutable terms and both authenticated participants",f=>{
 const p=f.propose(),a=f.approve(p,f.A),b=f.approve(p,f.B);
 return p.terms.version===1&&p.terms.initiator_id===f.A.citizen_id&&p.terms.required_participants.length===2&&
  p.terms_digest.length===64&&a.status==="PENDING"&&a.approvals.length===1&&b.status==="READY"&&
  b.approvals.length===2&&b.approvals.every(x=>x.terms_digest===p.terms_digest)&&
  b.approvals[0].receipt!==b.approvals[1].receipt;
});
await fixture("outsider cannot approve, revoke, read or substitute",f=>{
 const p=f.propose(),t=f.terms(p);
 return denied(()=>f.approve(p,f.C),"CONSENT_UNKNOWN")&&denied(()=>f.revoke(p,f.C),"CONSENT_UNKNOWN")&&
  denied(()=>f.write(f.A,"consent_approve",{...t,citizen_id:f.B.citizen_id}),"INVALID_ARGUMENTS")&&
  denied(()=>f.write(f.A,"consent_approve",{...t,approval_ref:"forged"}),"INVALID_ARGUMENTS")&&
  denied(()=>f.write(f.C,"consent_propose",{domain:"production",action:{...p.terms.action,actor_id:f.A.citizen_id},expires_in_seconds:600}),"CONSENT_ACTION")&&
  f.read(p).approvals.length===0;
});
await fixture("missing recipient or donor approval refuses",f=>{
 f.harvest();const p=f.propose();f.approve(p,f.B);
 const q=f.propose(f.gift("OTHER"));f.approve(q,f.A);
 return denied(()=>f.execute(p),"CONSENT_REQUIRED")&&denied(()=>f.execute(q),"CONSENT_REQUIRED")&&f.qty(f.A)===2;
});
await fixture("terms digest, SKU, ID and recipient cannot change",f=>{
 f.harvest();const p=f.ready(),a=p.terms.action,before=f.state();
 return denied(()=>f.write(f.A,"consent_approve",{...f.terms(p),terms_digest:"0".repeat(64)}),"TERMS_CHANGED")&&
  denied(()=>f.execute(p,{...a,sku:"POTERIE"}),"TERMS_CHANGED")&&
  denied(()=>f.execute(p,{...a,id:"PROD-CHANGED"}),"TERMS_CHANGED")&&
  denied(()=>f.execute(p,{...a,recipient_id:f.C.citizen_id}),"TERMS_CHANGED")&&
  denied(()=>f.act(f.A,"production",a,{terms:{...f.terms(p),terms_digest:"0".repeat(64)}}),"TERMS_CHANGED")&&
  denied(()=>f.act(f.A,"production",a,{body:"Extra terms",terms:f.terms(p)}),"UNEXPECTED_BODY")&&
  f.state()===before&&f.read(p).status==="READY";
});
await fixture("recipient cannot execute in place of donor and third party cannot execute",f=>{
 const p=f.ready(),a=p.terms.action;
 return denied(()=>f.execute(p,{...a,recipient_id:f.A.citizen_id},f.B),"CONSENT_INITIATOR_REQUIRED")&&
  denied(()=>f.execute(p,a,f.C),"CONSENT_UNKNOWN")&&f.read(p).status==="READY";
});
await fixture("reject client supplied proof, generic domain and self gift",f=>{
 const a=f.gift();
 return denied(()=>f.act(f.A,"production",{...a,acceptance_ref:"forged"}),"ACTION_SHAPE")&&
  denied(()=>f.act(f.A,"production",a),"CONSENT_REQUIRED")&&
  denied(()=>f.propose({...a,recipient_id:f.A.citizen_id}),"CONSENT_ACTION")&&
  denied(()=>f.write(f.A,"consent_propose",{domain:"family",action:a,expires_in_seconds:600}),"CONSENT_ACTION")&&
  denied(()=>f.propose(a,f.A,59),"CONSENT_ACTION");
});
await fixture("participant-only list and pagination, no public exposure",f=>{
 const p=f.propose(f.gift("ONE")),q=f.propose(f.gift("TWO"));f.approve(p,f.A);
 const one=f.call(f.B,"consent_list",{limit:1}),two=f.call(f.B,"consent_list",{after:one.next,limit:1});
 return one.consents.length===1&&two.consents.length===1&&new Set([one.consents[0].consent_id,two.consents[0].consent_id]).size===2&&
  [p.consent_id,q.consent_id].every(c=>!JSON.stringify(f.call(f.C,"history")).includes(c))&&f.call(f.C,"consent_list").consents.length===0;
});
await fixture("veto before or after approval is final",f=>{
 f.harvest();const p=f.ready(),q=f.propose(f.gift("VETO"));
 return f.revoke(p,f.B).status==="REVOKED"&&f.revoke(q,f.B).status==="REVOKED"&&
  denied(()=>f.execute(p),"CONSENT_REVOKED")&&denied(()=>f.approve(q,f.A),"CONSENT_REVOKED")&&
  denied(()=>f.approve(p,f.B),"CONSENT_REVOKED")&&f.qty(f.A)===2;
});
await fixture("expiration is evaluated at exact boundary without activity",f=>{
 f.harvest();const p=f.ready(),end=Date.parse(p.terms.expires_at),events=f.events().length;
 return withTime(end,()=>f.read(p).status==="EXPIRED"&&
  denied(()=>f.execute(p),"CONSENT_EXPIRED")&&denied(()=>f.approve(p,f.B),"CONSENT_EXPIRED")&&
  denied(()=>f.revoke(p,f.A),"CONSENT_EXPIRED"))&&f.events().length===events&&f.qty(f.A)===2;
});
await fixture("revoked citizen cannot leave a usable approval",f=>{
 f.harvest();const p=f.ready();f.s.admin("revoke",{citizen_id:f.B.citizen_id});
 return f.read(p).status==="INELIGIBLE"&&denied(()=>f.execute(p),"CONSENT_PARTICIPANT_INACTIVE")&&f.qty(f.A)===2&&
  denied(()=>f.read(p,f.B),"UNAUTHORIZED");
});
await fixture("successful gift publishes actual approval, transfers one unit and consumes exactly once",f=>{
 f.harvest();const p=f.ready(),count=f.events().length,r=f.execute(p,p.terms.action,f.A,"gift-idempotent"),history=f.events().slice(count);
 const accepted=history.find(e=>e.kind==="CONSENT_USED"),gift=history.find(e=>e.kind==="CIVIC_ACT"),entry=f.s.snapshot().registries["society/PRODUCTION.json"].entries[p.terms.action.id];
 return r.ok&&history.length===2&&accepted.actor===f.B.citizen_id&&gift.actor===f.A.citizen_id&&
  JSON.parse(accepted.body).approval.receipt===p.approvals.find(a=>a.citizen_id===f.B.citizen_id).receipt&&
  hash(JSON.stringify(canon(JSON.parse(gift.body).consent.bound_terms)))===p.terms_digest&&
  entry.acceptance_ref===r.acceptance_ref&&entry.source_ref===r.receipt&&
  f.qty(f.A)===1&&f.qty(f.B)===1&&f.read(p).status==="CONSUMED"&&f.read(p).consumed_ref===r.receipt&&
  f.execute(p,p.terms.action,f.A,"gift-idempotent").receipt===r.receipt&&
  denied(()=>f.execute(p),"CONSENT_CONSUMED")&&denied(()=>f.revoke(p,f.B),"CONSENT_CONSUMED")&&f.events().length===count+2;
});
await fixture("approval and proposal request retries do not duplicate state",f=>{
 const args={domain:"production",action:f.gift(),expires_in_seconds:600};
 const p=f.write(f.A,"consent_propose",args,"same-proposal"),q=f.write(f.A,"consent_propose",args,"same-proposal");
 const a=f.approve(p,f.A,"same-approve"),b=f.approve(p,f.A,"same-approve");
 return p.consent_id===q.consent_id&&a.approvals[0].receipt===b.approvals[0].receipt&&
  denied(()=>f.approve(p,f.A),"CONSENT_ALREADY_APPROVED")&&
  denied(()=>f.write(f.A,"consent_propose",{...args,expires_in_seconds:601},"same-proposal"),"REQUEST_ID_CONFLICT")&&f.read(p).approvals.length===1;
});
await fixture("insufficient stock rolls back consent use, events, registry and request",f=>{
 const p=f.ready(),before=f.state();const fails=denied(()=>f.execute(p,p.terms.action,f.A,"retry-after-stock"),"INVALID_RESULT");
 if(!fails||f.state()!==before||f.read(p).status!=="READY")return false;
 f.harvest();return f.execute(p,p.terms.action,f.A,"retry-after-stock").ok&&f.qty(f.B)===1;
});
await fixture("expiry between authorization and consumption rolls back all effects",f=>{
 f.harvest();const p=f.ready(),end=Date.parse(p.terms.expires_at),before=f.state();
 const original=Date.now;let count=0;let refused;
 try{Date.now=()=>++count===1?end-1:end;refused=denied(()=>f.execute(p),"CONSENT_EXPIRED")}
 finally{Date.now=original}
 return refused&&count>=2&&f.state()===before&&f.read(p).status==="READY"&&f.qty(f.B)===0;
});
await fixture("recipient capacity rolls back without consuming",f=>{
 f.harvest();for(let i=0;i<10;i++)f.harvest(f.B,"CAP-"+i);
 const p=f.ready(),before=f.state();
 return f.qty(f.B)===20&&denied(()=>f.execute(p),"INVALID_RESULT")&&f.state()===before&&f.read(p).status==="READY";
});
await fixture("reserved stock remains protected",f=>{
 f.harvest();f.act(f.A,"market",{kind:"OPEN_SHOP",shop_id:"SHOP-CONSENT",title:"Atelier",description:"Objets"});
 for(let i=0;i<2;i++)f.act(f.A,"market",{kind:"LIST_STOCK",offer_id:"OFF-CONSENT-"+i,shop_id:"SHOP-CONSENT",price:1,description:"Argile",stock_sku:"ARGILE"});
 const p=f.ready(),before=f.state();
 return denied(()=>f.execute(p),"INVALID_RESULT")&&f.state()===before&&f.read(p).status==="READY";
});
await fixture("same production ID in distinct proposals cannot be executed twice",f=>{
 f.harvest();const a=f.gift("ONE-ID"),p=f.ready(a),q=f.ready(a);
 f.execute(p);const before=f.state();
 return denied(()=>f.execute(q),"INPUT")&&f.state()===before&&f.read(q).status==="READY"&&f.qty(f.B)===1;
});
await fixture("concurrent independent SQLite connections allow one consumption",async f=>{
 f.harvest();const p=f.ready(),op={a:f.A,name:"civic_act",args:{domain:"production",action:p.terms.action,terms:f.terms(p)}};
 const r=await race(f,[op,op]);
 return r.filter(v=>v.ok).length===1&&r.filter(v=>v.error==="CONSENT_CONSUMED").length===1&&
  f.read(p).status==="CONSUMED"&&f.qty(f.B)===1&&f.events().filter(e=>e.kind==="CONSENT_USED").length===1;
});
await fixture("concurrent revocation and execution are serialized",async f=>{
 f.harvest();const p=f.ready(),r=await race(f,[
  {a:f.A,name:"civic_act",args:{domain:"production",action:p.terms.action,terms:f.terms(p)}},
  {a:f.B,name:"consent_revoke",args:f.terms(p)}]);
 return r.filter(v=>v.ok).length===1&&(r[0].ok?
  r[1].error==="CONSENT_CONSUMED"&&f.read(p).status==="CONSUMED"&&f.qty(f.B)===1:
  r[0].error==="CONSENT_REVOKED"&&f.read(p).status==="REVOKED"&&f.qty(f.B)===0);
});
await fixture("pending proposal limit and expiry free capacity without deletion",f=>{
 for(let i=0;i<3;i++)f.propose(f.gift("PENDING-"+i),f.A,60);
 const rows=f.call(f.B,"consent_list").consents,end=Math.max(...rows.map(p=>Date.parse(p.terms.expires_at)));
 return denied(()=>f.propose(f.gift("LIMIT")),"CONSENT_LIMIT")&&
  withTime(end,()=>f.propose(f.gift("LATER")).status==="PENDING"&&f.call(f.B,"consent_list").consents.filter(p=>p.status==="EXPIRED").length===3);
});
await fixture("pause blocks consent writes while allowing read-only consultation",f=>{
 const p=f.propose();f.s.admin("pause");
 const pass=f.read(p).status==="PENDING"&&denied(()=>f.approve(p,f.A),"WORLD_CLOSED")&&denied(()=>f.revoke(p,f.B),"WORLD_CLOSED");
 f.s.admin("resume");return pass&&f.approve(p,f.A).status==="PENDING";
});
await fixture("restart preserves approvals, terminal state and exact receipt",f=>{
 f.harvest();const p=f.ready(),world=f.s.meta().world_id;f.restart();
 const r=f.execute(p);f.restart();
 return f.s.meta().world_id===world&&f.read(p).status==="CONSUMED"&&f.read(p).consumed_ref===r.receipt&&f.qty(f.B)===1;
});
await fixture("v1 additive migration preserves world, memory and history",f=>{
 f.write(f.A,"memory_put",{key:"fixture",body:"memory",expected_revision:0});
 f.harvest();const state=f.state(),world=f.s.meta().world_id;
 f.s.tx(true,()=>{f.s.db.exec("DROP TABLE consent_approvals; DROP TABLE consent_proposals");f.s.set("schema_version",1)});
 f.restart();return f.s.meta().schema_version===2&&f.s.meta().world_id===world&&f.state()===state&&
  f.call(f.A,"memory_read",{key:"fixture"}).body==="memory"&&f.propose().status==="PENDING"&&
  f.s.all("PRAGMA foreign_key_check").length===0;
});
await fixture("existing v2 missing consent ledger fails closed",f=>{
 f.propose();f.s.tx(true,()=>f.s.db.exec("DROP TABLE consent_approvals"));
 return denied(()=>new WorldStore(f.path),"CONSENT_SCHEMA_INTEGRITY");
});
await fixture("consumed consent rejects a corrupted public receipt",f=>{
 f.harvest();const p=f.ready(),r=f.execute(p);f.s.tx(true,()=>f.s.run("UPDATE events SET body=? WHERE seq=?","{}",r.seq));
 return denied(()=>f.read(p),"CONSENT_INTEGRITY");
});
await fixture("HTTP MCP tools list and independently authenticated approvals",async f=>{
 const s=new WorldStore(f.path),server=createMcpServer(s);server.listen(0,"127.0.0.1");await once(server,"listening");
 try{
  const url="http://127.0.0.1:"+server.address().port+"/mcp";
  const rpc=async(a,method,params={})=>(await (await fetch(url,{method:"POST",headers:{Authorization:"Bearer "+a.token,"Content-Type":"application/json"},body:JSON.stringify({jsonrpc:"2.0",id:1,method,params})})).json()).result;
  const tool=async(a,name,args)=>{const r=await rpc(a,"tools/call",{name,arguments:args});return {error:r.isError,value:JSON.parse(r.content[0].text)}};
  const list=await rpc(f.A,"tools/list");if(!list.tools.some(t=>t.name==="consent_approve"))return false;
  const p=(await tool(f.A,"consent_propose",w({domain:"production",action:f.gift(),expires_in_seconds:600}))).value;
  const a=await tool(f.A,"consent_approve",w(f.terms(p))),b=await tool(f.B,"consent_approve",w(f.terms(p))),c=await tool(f.C,"consent_read",{consent_id:p.consent_id});
  return !a.error&&!b.error&&a.value.status==="PENDING"&&b.value.status==="READY"&&c.error&&c.value.error==="CONSENT_UNKNOWN";
 }finally{server.closeAllConnections();await new Promise(r=>server.close(r));s.close()}
});
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const report={passed:cases.filter(c=>c.pass).length,total:cases.length,cases};console.log(JSON.stringify(report,null,2));if(report.passed!==report.total)process.exitCode=1;
}
