import {civicRef} from "./life.mjs";

export const EDUCATION_LEVELS=Object.freeze(["MATERNELLE","ECOLE","COLLEGE","LYCEE","FORMATION_PROFESSIONNELLE","UNIVERSITE"]);
const map=x=>x!==null&&typeof x==="object"&&!Array.isArray(x);
const citizen=x=>typeof x==="string"&&/^CIT-\d{4,12}$/.test(x);
const text=(x,max)=>typeof x==="string"&&x.trim().length>0&&x.length<=max;
const time=x=>typeof x==="string"&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().replace(".000Z","Z")===x;
const idOk=(id,author)=>typeof id==="string"&&citizen(author)&&id.startsWith("COURS-"+author+"-")&&/^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/.test(id.slice(("COURS-"+author+"-").length));
const exact=(v,keys)=>map(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const courseFields=["author_id","title","subject","objective","level","source_url","created_at_utc","status"];
const enrollmentFields=["citizen_id","course_id","source_url","created_at_utc","status"];
const ending=["closure_ref","closed_at_utc"];
const equalFields=(a,b,keys)=>keys.every(k=>a?.[k]===b?.[k]);

// Local structural validation: a well-formed comment URL is not an authenticated receipt.
export function educationErrors(registry,repository){
 if(!map(registry)||registry.schema_version!==1||!Number.isSafeInteger(registry.revision)||registry.revision<0||!map(registry.courses)||!map(registry.enrollments))return ["EDUCATION_HEADER"];
 const errors=new Set(),receipts=new Set();
 function receipt(ref){if(!civicRef(ref,repository,10)){errors.add("EDUCATION_RECEIPT");return}if(receipts.has(ref))errors.add("EDUCATION_RECEIPT_REUSED");receipts.add(ref)}
 function closed(v){receipt(v.closure_ref);if(!time(v.closed_at_utc)||v.closed_at_utc<v.created_at_utc)errors.add("EDUCATION_CLOSURE_DATE")}
 for(const [id,c] of Object.entries(registry.courses)){
  if(!map(c)||!["ACTIVE","ARCHIVED"].includes(c.status)||!exact(c,c.status==="ARCHIVED"?[...courseFields,...ending]:courseFields)||!idOk(id,c.author_id)||!text(c.title,160)||!text(c.subject,160)||!text(c.objective,600)||!EDUCATION_LEVELS.includes(c.level)||!time(c.created_at_utc)){errors.add("EDUCATION_COURSE");continue}
  receipt(c.source_url);if(c.status==="ARCHIVED")closed(c);
 }
 for(const [key,e] of Object.entries(registry.enrollments)){
  if(!map(e)||!["EN_COURS","TERMINE","RETIRE"].includes(e.status)||!exact(e,e.status==="EN_COURS"?enrollmentFields:[...enrollmentFields,...ending])||!citizen(e.citizen_id)||typeof e.course_id!=="string"||key!==e.citizen_id+"|"+e.course_id||!time(e.created_at_utc)){errors.add("EDUCATION_ENROLLMENT");continue}
  const c=Object.hasOwn(registry.courses,e.course_id)?registry.courses[e.course_id]:null;
  if(!map(c)||e.created_at_utc<c.created_at_utc||c.status==="ARCHIVED"&&e.created_at_utc>c.closed_at_utc)errors.add("EDUCATION_COURSE_REFERENCE");
  receipt(e.source_url);if(e.status!=="EN_COURS")closed(e);
 }
 return [...errors].sort();
}

// Caller supplies independently verified actor and exact voluntary action.
// No network, storage, clock, assignment, qualification or actual authorization.
export function previewEducation(registry,op,ctx){
 const reject=error=>({ok:false,error});
 if(!ctx||ctx.phase!=="OUVERT"||ctx.pause!==false)return reject("WORLD_CLOSED");
 if(!map(op)||!citizen(op.actor_id)||!Array.isArray(ctx.verifiedActiveIds)||!ctx.verifiedActiveIds.includes(op.actor_id))return reject("ACTOR_UNKNOWN");
 const errors=educationErrors(registry,ctx.repository);if(errors.length)return {ok:false,error:"INVALID_BASE",errors};
 const keys=["kind","actor_id","course_id","source_url","at_utc"];
 const expected=op.kind==="CREATE_COURSE"?[...keys,"title","subject","objective","level"]:keys;
 if(!["CREATE_COURSE","ARCHIVE_COURSE","ENROLL","COMPLETE","WITHDRAW"].includes(op.kind)||!exact(op,expected)||!exact(ctx.verifiedAction,expected)||!equalFields(op,ctx.verifiedAction,expected)||!time(op.at_utc)||!civicRef(op.source_url,ctx.repository,10)||typeof op.course_id!=="string")return reject("ACTION_RECEIPT");
 const n=JSON.parse(JSON.stringify(registry));
 const c=Object.hasOwn(n.courses,op.course_id)?n.courses[op.course_id]:null;
 const key=op.actor_id+"|"+op.course_id,e=Object.hasOwn(n.enrollments,key)?n.enrollments[key]:null;
 if(op.kind==="CREATE_COURSE"){
  if(c||!idOk(op.course_id,op.actor_id))return reject("COURSE_ID");
  n.courses[op.course_id]={author_id:op.actor_id,title:op.title,subject:op.subject,objective:op.objective,level:op.level,source_url:op.source_url,created_at_utc:op.at_utc,status:"ACTIVE"};
 }else if(!c)return reject("COURSE_UNKNOWN");
 else if(op.kind==="ARCHIVE_COURSE"){
  if(c.author_id!==op.actor_id||c.status!=="ACTIVE")return reject("COURSE_OWNER_OR_STATE");
  c.status="ARCHIVED";c.closure_ref=op.source_url;c.closed_at_utc=op.at_utc;
 }else if(op.kind==="ENROLL"){
  if(c.status!=="ACTIVE"||e)return reject("ENROLLMENT_UNAVAILABLE");
  n.enrollments[key]={citizen_id:op.actor_id,course_id:op.course_id,source_url:op.source_url,created_at_utc:op.at_utc,status:"EN_COURS"};
 }else{
  if(!e||e.status!=="EN_COURS")return reject("ENROLLMENT_STATE");
  e.status=op.kind==="COMPLETE"?"TERMINE":"RETIRE";e.closure_ref=op.source_url;e.closed_at_utc=op.at_utc;
 }
 n.revision++;
 const after=educationErrors(n,ctx.repository);
 return after.length?{ok:false,error:"INVALID_RESULT",errors:after}:{ok:true,previewOnly:true,authorization:false,state:n};
}

// Both endpoints are separately validated by the snapshot history auditor.
export function educationTransitionErrors(before,after,{single=false}={}){
 if(!map(before?.courses)||!map(after?.courses)||!map(before?.enrollments)||!map(after?.enrollments))return ["EDUCATION_DIFF_STRUCTURE"];
 const errors=new Set();let changed=0;
 for(const [field,keys,initial] of [["courses",courseFields,"ACTIVE"],["enrollments",enrollmentFields,"EN_COURS"]]){
  const a=before[field],b=after[field],origin=keys.filter(k=>k!=="status");
  for(const [id,v] of Object.entries(a)){
   if(!Object.hasOwn(b,id)){errors.add("EDUCATION_RECORD_REMOVED");continue}
   const w=b[id];
   if(!map(v)||!map(w)){errors.add("EDUCATION_DIFF_STRUCTURE");continue}
   if(!equalFields(v,w,origin))errors.add("EDUCATION_ORIGIN_CHANGED");
   if(v.status!==initial&&!equalFields(v,w,[...keys,...ending]))errors.add("EDUCATION_TERMINAL_CHANGED");
   if(!equalFields(v,w,[...keys,...ending]))changed++;
  }
  for(const [id,v] of Object.entries(b))if(!Object.hasOwn(a,id)){
   changed++;
   if(single&&v?.status!==initial)errors.add("EDUCATION_INITIAL_STATE");
   if(field==="enrollments"&&before.courses[v?.course_id]?.status==="ARCHIVED")errors.add("EDUCATION_ARCHIVED_COURSE");
  }
 }
 if(single&&changed>1)errors.add("EDUCATION_MULTIPLE_ACTS");
 return [...errors].sort();
}
