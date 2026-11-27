import {civicRef,creationErrors} from "./life.mjs";
const map=x=>x!==null&&typeof x==="object"&&!Array.isArray(x);
const exact=(x,keys)=>map(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const cit=x=>typeof x==="string"&&/^CIT-\d{4,12}$/.test(x);
const str=(x,max)=>typeof x==="string"&&x.trim().length>0&&x.length<=max;
const id=(x,p)=>typeof x==="string"&&new RegExp("^"+p+"-[A-Za-z0-9][A-Za-z0-9._-]{0,79}$").test(x);
const own=(x,k)=>map(x)&&typeof k==="string"&&Object.hasOwn(x,k)?x[k]:null;
const clone=x=>JSON.parse(JSON.stringify(x));
const issues=[8,9,19],kinds=["FICTION","OEUVRE_ORIGINALE","RESSOURCE_PUBLIQUE"];
const issueOf=(ref,repo)=>issues.find(n=>civicRef(ref,repo,n));
const itemKeys=["author_id","title","kind","source_url","notice_ref","description","rights_note","status"];
const same=(a,b,keys)=>keys.every(k=>a?.[k]===b?.[k]);
const fail=error=>({ok:false,error});
function publicUrl(x){
 if(typeof x!=="string"||!x.startsWith("https://")||x.length>1000||/[\s\\]/.test(x))return false;
 try{
  const authority=/^https:\/\/([a-z0-9.-]+)(?:[\/#]|$)/i.exec(x);
  if(!authority||x.includes("?"))return false;
  const u=new URL(x);
  // A conservative shape check, not a DNS, access, rights or provenance check.
  return u.hostname===authority[1].toLowerCase()&&u.protocol==="https:"&&!u.username&&!u.password&&!u.port&&!u.search&&
   /^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(u.hostname)&&/[a-z]{2,}$/.test(u.hostname)&&
   !/(^|\.)(localhost|local|internal|test|invalid|example|onion)$/.test(u.hostname)&&
   !/(^|\.)(github\.com|githubusercontent\.com|gitlab\.com|bitbucket\.org)$/.test(u.hostname);
 }catch{return false}
}
function itemId(k,author){return cit(author)&&typeof k==="string"&&k.startsWith("OBJ-"+author+"-")&&/^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/.test(k.slice(("OBJ-"+author+"-").length))}
export function culturalCatalogueErrors(c,repo){
 if(!map(c)||c.schema_version!==1||c.fictional_objects!==true||!Number.isSafeInteger(c.revision)||c.revision<0||!map(c.items)||Object.keys(c).some(k=>!["schema_version","fictional_objects","revision","items","note"].includes(k))||Object.hasOwn(c,"note")&&(typeof c.note!=="string"||c.note.length>600))return ["CULTURE_HEADER"];
 const errors=new Set(),refs=new Set();
 const receipt=(r,issue)=>{if(!civicRef(r,repo,issue)){errors.add("CULTURE_RECEIPT");return}if(refs.has(r))errors.add("CULTURE_REF_REUSED");refs.add(r)};
 for(const [k,v] of Object.entries(c.items)){
  if(!map(v)||!["ACTIVE","ARCHIVED"].includes(v.status)||!exact(v,[...itemKeys,...(v.status==="ARCHIVED"?["closure_ref"]:[])])||!itemId(k,v.author_id)||!str(v.title,160)||!str(v.description,600)||!str(v.rights_note,300)||!kinds.includes(v.kind)){errors.add("CULTURE_ITEM");continue}
  const issue=issueOf(v.notice_ref,repo);
  receipt(v.notice_ref,issue);
  if(v.kind==="RESSOURCE_PUBLIQUE"?!publicUrl(v.source_url):!issueOf(v.source_url,repo))errors.add("CULTURE_SOURCE");
  if(v.status==="ARCHIVED")receipt(v.closure_ref,issue);
 }
 return [...errors].sort();
}
function actor(op,ctx){
 return map(op)&&cit(op.actor_id)&&Array.isArray(ctx.verifiedActiveIds)&&ctx.verifiedActiveIds.includes(op.actor_id);
}
function verified(op,ctx,keys,issue){
 return exact(op,keys)&&exact(ctx.verifiedAction,keys)&&same(op,ctx.verifiedAction,keys)&&civicRef(op.source_ref,ctx.repository,issue);
}
// A declared verification is a caller precondition, not authenticated by this module.
export function previewCatalogue(c,op,ctx){
 if(ctx?.phase!=="OUVERT"||ctx.pause!==false)return fail("WORLD_CLOSED");
 if(!actor(op,ctx))return fail("ACTOR_UNKNOWN");
 const errors=culturalCatalogueErrors(c,ctx.repository);if(errors.length)return {ok:false,error:"INVALID_BASE",errors};
 const base=["kind","actor_id","item_id","source_ref"];
 const n=clone(c),v=own(n.items,op.item_id);
 if(op.kind==="PUBLISH"){
  if(v||!itemId(op.item_id,op.actor_id)||!verified(op,ctx,[...base,"title","item_kind","source_url","description","rights_note"],issueOf(op.source_ref,ctx.repository)))return fail("NOTICE_OR_RECEIPT");
  const s=ctx.verifiedSource;
  if(!s||s.url!==op.source_url||s.kind!==op.item_kind||s.shareable!==true||s.nonProfessional!==true||s.requiredConsentsVerified!==true||op.item_kind==="RESSOURCE_PUBLIQUE"&&s.independentPublic!==true)return fail("SOURCE_NOT_VERIFIED");
  n.items[op.item_id]={author_id:op.actor_id,title:op.title,kind:op.item_kind,source_url:op.source_url,notice_ref:op.source_ref,description:op.description,rights_note:op.rights_note,status:"ACTIVE"};
 }else if(op.kind==="ARCHIVE"){
  if(!v||v.author_id!==op.actor_id||v.status!=="ACTIVE"||!verified(op,ctx,base,issueOf(v.notice_ref,ctx.repository)))return fail("NOTICE_OWNER_OR_STATE");
  v.status="ARCHIVED";v.closure_ref=op.source_ref;
 }else return fail("UNKNOWN_OPERATION");
 n.revision++;const after=culturalCatalogueErrors(n,ctx.repository);
 return after.length?{ok:false,error:"INVALID_RESULT",errors:after}:{ok:true,previewOnly:true,authorization:false,state:n};
}
// Local operator view of active civic notices only; no external retrieval.
export function browseCatalogue(c,repo,filters={}){
 if(culturalCatalogueErrors(c,repo).length||!map(filters)||Object.keys(filters).some(k=>!["kind","query"].includes(k))||Object.hasOwn(filters,"kind")&&!kinds.includes(filters.kind)||Object.hasOwn(filters,"query")&&!str(filters.query,160))return null;
 const norm=s=>s.normalize("NFD").replace(/\p{M}/gu,"").toLowerCase();
 const q=Object.hasOwn(filters,"query")?norm(filters.query.trim()):null;
 const kind=Object.hasOwn(filters,"kind")?filters.kind:null;
 const items=Object.entries(c.items).filter(([,v])=>v.status==="ACTIVE"&&(!kind||v.kind===kind)&&(!q||norm(v.title+" "+v.description).includes(q))).sort(([a],[b])=>a<b?-1:a>b?1:0).map(([id,v])=>({id,...v}));
 return {readOnly:true,authorization:false,items};
}
export function catalogueTransitionErrors(a,b,{single=false}={}){
 if(!map(a?.items)||!map(b?.items))return ["CULTURE_DIFF_STRUCTURE"];
 const errors=new Set();let acts=0;
 for(const [k,v] of Object.entries(a.items)){
  const w=own(b.items,k);
  if(!w){errors.add("CULTURE_NOTICE_REMOVED");continue}
  if(!same(v,w,itemKeys.filter(x=>x!=="status")))errors.add("CULTURE_ORIGIN_CHANGED");
  if(v.status==="ARCHIVED"&&!same(v,w,[...itemKeys,"closure_ref"]))errors.add("CULTURE_TERMINAL_CHANGED");
  if(!same(v,w,[...itemKeys,"closure_ref"]))acts++;
 }
 for(const [k,v] of Object.entries(b.items))if(!Object.hasOwn(a.items,k)){acts++;if(single&&v.status!=="ACTIVE")errors.add("CULTURE_INITIAL_STATE")}
 if(single&&(acts>1||acts===0&&a.revision!==b.revision))errors.add("CULTURE_MULTIPLE_ACTS");
 return [...errors].sort();
}

const creationFields={
 FOUND:["title","issue"],JOIN:[],LEAVE:[],PUBLISH_FRAGMENT:["part_id"],WITHDRAW_FRAGMENT:["part_id"],CLOSE:[],ARCHIVE:[]
};
export function previewCreation(c,op,ctx){
 if(ctx?.phase!=="OUVERT"||ctx.pause!==false)return fail("WORLD_CLOSED");
 if(!actor(op,ctx))return fail("ACTOR_UNKNOWN");
 const errors=creationErrors(c,ctx.repository);if(errors.length)return {ok:false,error:"INVALID_BASE",errors};
 const fields=own(creationFields,op.kind);
 if(!fields||!id(op.work_id,"CREA"))return fail("UNKNOWN_OPERATION_OR_ID");
 const n=clone(c),w=own(n.works,op.work_id),key=op.work_id+"|"+op.actor_id,m=own(n.memberships,key);
 const issue=op.kind==="FOUND"?op.issue:w?.issue;
 if(!issues.includes(issue)||!verified(op,ctx,["kind","actor_id","work_id","source_ref",...fields],issue))return fail("ACTION_RECEIPT");
 if(op.kind==="FOUND"){
  if(w||Object.values(n.works).some(x=>x.founder_id===op.actor_id&&x.status==="OPEN"))return fail("WORK_UNAVAILABLE");
  n.works[op.work_id]={founder_id:op.actor_id,title:op.title,issue,proposal_ref:op.source_ref,status:"OPEN"};
  n.memberships[key]={work_id:op.work_id,citizen_id:op.actor_id,status:"JOINED",consent_ref:op.source_ref};
 }else if(!w)return fail("WORK_UNKNOWN");
 else if(op.kind==="JOIN"){
  if(w.status!=="OPEN"||m?.status==="JOINED")return fail("MEMBERSHIP_UNAVAILABLE");
  if(!m)n.memberships[key]={work_id:op.work_id,citizen_id:op.actor_id,status:"JOINED",consent_ref:op.source_ref};
  else{(m.history??=[]).push({status:"JOINED",source_ref:op.source_ref});m.status="JOINED"}
 }else if(op.kind==="LEAVE"){
  if(m?.status!=="JOINED")return fail("MEMBERSHIP_UNAVAILABLE");
  (m.history??=[]).push({status:"LEFT",source_ref:op.source_ref});m.status="LEFT";
 }else if(op.kind==="PUBLISH_FRAGMENT"){
  if(w.status!=="OPEN"||m?.status!=="JOINED"||!id(op.part_id,"PART")||own(n.contributions,op.part_id))return fail("FRAGMENT_UNAVAILABLE");
  n.contributions[op.part_id]={work_id:op.work_id,citizen_id:op.actor_id,status:"PUBLISHED",source_ref:op.source_ref};
 }else if(op.kind==="WITHDRAW_FRAGMENT"){
  const part=own(n.contributions,op.part_id);
  if(!part||part.work_id!==op.work_id||part.citizen_id!==op.actor_id||part.status!=="PUBLISHED")return fail("FRAGMENT_OWNER_OR_STATE");
  part.status="WITHDRAWN";part.withdrawal_ref=op.source_ref;
 }else{
  if(w.founder_id!==op.actor_id||w.status!=="OPEN")return fail("WORK_OWNER_OR_STATE");
  w.status=op.kind==="CLOSE"?"CLOSED":"ARCHIVED";w.closure_ref=op.source_ref;
 }
 n.revision++;const after=creationErrors(n,ctx.repository);
 return after.length?{ok:false,error:"INVALID_RESULT",errors:after}:{ok:true,previewOnly:true,authorization:false,state:n};
}
const workKeys=["founder_id","title","issue","proposal_ref","status","closure_ref"];
const memberKeys=["work_id","citizen_id","consent_ref","status"];
const partKeys=["work_id","citizen_id","source_ref","status","withdrawal_ref"];
// Endpoints are structurally checked separately; multi-commit audits cannot reconstruct
// ordering between independent records. Single-commit mode checks one civic act.
export function creationTransitionErrors(a,b,{single=false}={}){
 if(!["works","memberships","contributions"].every(k=>map(a?.[k])&&map(b?.[k])))return ["CREATION_DIFF_STRUCTURE"];
 const errors=new Set();let acts=0;
 for(const [field,keys,initial] of [["works",workKeys,"OPEN"],["memberships",memberKeys,"JOINED"],["contributions",partKeys,"PUBLISHED"]]){
  for(const [k,v] of Object.entries(a[field])){
   const w=own(b[field],k);
   if(!w){errors.add("CREATION_RECORD_REMOVED");continue}
   if(!same(v,w,keys.filter(x=>!["status","closure_ref","withdrawal_ref"].includes(x))))errors.add("CREATION_ORIGIN_CHANGED");
   if(field==="memberships"){
    const old=v.history??[],next=w.history??[];
    if(!Array.isArray(old)||!Array.isArray(next)||old.length>next.length||old.some((e,i)=>!same(e,next[i],["status","source_ref"]))){errors.add("CREATION_MEMBERSHIP_HISTORY");continue}
    const added=next.slice(old.length);
    if(added.length||v.status!==w.status)acts+=Math.max(1,added.length);
    if(own(a.works,v.work_id)?.status!=="OPEN"&&added.some(e=>e.status==="JOINED"))errors.add("CREATION_CLOSED_WORK");
   }else{
    if(v.status!==initial&&!same(v,w,keys))errors.add("CREATION_TERMINAL_CHANGED");
    if(!same(v,w,keys))acts++;
   }
  }
  for(const [k,v] of Object.entries(b[field]))if(!Object.hasOwn(a[field],k)){
   const oldWork=own(a.works,v.work_id),newWork=own(b.works,v.work_id);
   const founderPair=field==="memberships"&&!oldWork&&newWork?.founder_id===v.citizen_id&&newWork.proposal_ref===v.consent_ref;
   if(!founderPair)acts++;
   if(single&&(v.status!==initial||field==="memberships"&&v.history!==undefined))errors.add("CREATION_INITIAL_STATE");
   if(field!=="works"&&oldWork&&oldWork.status!=="OPEN")errors.add("CREATION_CLOSED_WORK");
   if(single&&field==="contributions"&&own(a.memberships,v.work_id+"|"+v.citizen_id)?.status!=="JOINED")errors.add("CREATION_NOT_JOINED");
  }
 }
 if(single&&(acts>1||acts===0&&a.revision!==b.revision))errors.add("CREATION_MULTIPLE_ACTS");
 return [...errors].sort();
}
