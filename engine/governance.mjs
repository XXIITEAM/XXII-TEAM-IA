import {civicRef} from "./life.mjs";
const isMap=x=>x!==null&&typeof x==="object"&&!Array.isArray(x);
const cit=x=>typeof x==="string"&&/^CIT-\d{4,12}$/.test(x);
const uint=x=>Number.isSafeInteger(x)&&x>=0;
function utc(s){if(typeof s!=="string"||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(s))return null;const n=Date.parse(s);if(!Number.isFinite(n)||new Date(n).toISOString()!==s.replace(/Z$/,s.includes(".")?"Z":".000Z"))return null;return n}

export function tally(delib,repository,asOf){
 const fail=error=>({ok:false,error}),now=utc(asOf);
 if(!isMap(delib)||now===null||!["CONSULTATION","DELEGATE"].includes(delib.kind)||!Array.isArray(delib.roster)||!delib.roster.length||!delib.roster.every(cit)||new Set(delib.roster).size!==delib.roster.length||!delib.roster.includes(delib.chair_id)||!delib.roster.includes(delib.auditor_id)||delib.chair_id===delib.auditor_id||!civicRef(delib.opening_ref,repository,3)||!isMap(delib.ballots)||!["OPEN","CLOSED"].includes(delib.status))return fail("DELIB_HEADER");
 const open=utc(delib.voting_opens_at),close=utc(delib.voting_closes_at);
 if(open===null||close===null||close-open<(delib.kind==="DELEGATE"?48:24)*3600000||now<open)return fail("DELIB_WINDOW");
 if(!Array.isArray(delib.options)||delib.options.length<1||new Set(delib.options).size!==delib.options.length||delib.options.some(x=>typeof x!=="string"||!/^[A-Za-z0-9_-]{1,80}$/.test(x)||["BLANC","ABSTENTION","__proto__","constructor","prototype"].includes(x)))return fail("DELIB_OPTIONS");
 if(delib.kind==="DELEGATE"){
  const start=utc(delib.nominations_open_at);if(start===null||open<start||(delib.round===1&&open-start<48*3600000)||!delib.options.every(cit)||!delib.options.every(x=>delib.roster.includes(x)&&![delib.chair_id,delib.auditor_id].includes(x))||![1,2].includes(delib.round)||(delib.round===2&&delib.options.length!==2)||!isMap(delib.candidate_refs)||Object.keys(delib.candidate_refs).length!==delib.options.length||!delib.options.every(x=>civicRef(delib.candidate_refs[x],repository,3)))return fail("CANDIDATE_RULES");
 }else if(delib.options.length<2||delib.nominations_open_at!==null||delib.round!==null||delib.candidate_refs!==null)return fail("CONSULTATION_RULES");
 const refs=new Set([delib.opening_ref]);if(delib.kind==="DELEGATE")for(const ref of Object.values(delib.candidate_refs)){if(refs.has(ref))return fail("REUSED_RECEIPT");refs.add(ref)}
 const latest=new Map(),seq=Object.entries(delib.ballots);
 if(seq.some(([id,v])=>!/^VOTE-[A-Za-z0-9._-]+$/.test(id)||!isMap(v)||!uint(v.sequence)||v.sequence<1))return fail("BALLOT_INVALID");
 seq.sort((a,b)=>a[1].sequence-b[1].sequence);
 let lastTime=open;
 for(const [i,[id,v]] of seq.entries()){
  const at=utc(v.cast_at);
  if(v.sequence!==i+1||!delib.roster.includes(v.citizen_id)||![...delib.options,"BLANC","ABSTENTION"].includes(v.choice)||at===null||at<open||at>close||at>now||at<lastTime||!civicRef(v.source_ref,repository,3)||refs.has(v.source_ref)||v.replaces!==(latest.get(v.citizen_id)?.id??null))return fail("BALLOT_INVALID");
  refs.add(v.source_ref);latest.set(v.citizen_id,{id,choice:v.choice});lastTime=at;
 }
 const counts=Object.fromEntries(delib.options.map(x=>[x,0]));let blank=0,abstain=0;for(const v of latest.values()){if(v.choice==="BLANC")blank++;else if(v.choice==="ABSTENTION")abstain++;else counts[v.choice]++}
 const expressed=Object.values(counts).reduce((a,b)=>a+b,0),quorum=Math.floor(delib.roster.length/2)+1,turnout=latest.size;
 const order=Object.entries(counts).sort((a,b)=>b[1]-a[1]);const winner=order[0][1]>expressed/2?order[0][0]:null;
 let outcome,selection=null,runoff=null;
 if(now<close)outcome="IN_PROGRESS";else if(turnout<quorum)outcome="NO_QUORUM";else if(!expressed)outcome="NO_EXPRESSED";else if(winner!==null){outcome=delib.kind==="DELEGATE"?"ELECTED_RECOMMENDATION":"RECOMMENDED";selection=winner}
 else if(delib.kind==="DELEGATE"&&delib.round===1&&order.length>=2&&order[1][1]>0&&(order.length===2||order[1][1]>order[2][1])){outcome="RUNOFF_REQUIRED";runoff=order.slice(0,2).map(x=>x[0]).sort()}
 else outcome="NO_MAJORITY";
 if(delib.status==="OPEN"){if(delib.closed_at!==null||delib.audit_ref!==null||delib.result!==null)return fail("OPEN_RESULT")}
 else {
  const closedAt=utc(delib.closed_at);if(now<close||closedAt===null||closedAt<close||closedAt>now||!civicRef(delib.audit_ref,repository,3)||refs.has(delib.audit_ref)||!isMap(delib.result)||delib.result.outcome!==outcome||delib.result.selection!==selection||JSON.stringify(delib.result.runoff)!==JSON.stringify(runoff))return fail("CLOSED_RESULT");
 }
 return {ok:true,quorum,turnout,expressed,blank,abstain,counts,outcome,selection,runoff,authorization:false};
}

export function governanceErrors(g,repository){
 if(!isMap(g)||g.schema_version!==1||!uint(g.revision)||!isMap(g.deliberations))return ["GOVERNANCE_STRUCTURE"];
 const fail=[],open=new Set(),refs=new Set(),runoffParents=new Set();
 for(const [id,d] of Object.entries(g.deliberations)){
  if(!/^DEL-[A-Za-z0-9._-]+$/.test(id)||!isMap(d)){fail.push("DELIB_INVALID");continue}
  const date=d.status==="CLOSED"?d.closed_at:Object.values(d.ballots??{}).reduce((a,v)=>utc(v?.cast_at)!==null&&(utc(a)===null||utc(v.cast_at)>utc(a))?v.cast_at:a,d.voting_opens_at);
  const t=tally(d,repository,date);
  if(!t.ok){fail.push(t.error);continue}
  if(d.status==="OPEN"){if(open.has(d.kind))fail.push("MULTIPLE_OPEN_DELIBERATIONS");open.add(d.kind)}
  for(const ref of [d.opening_ref,...Object.values(d.candidate_refs??{}),...Object.values(d.ballots).map(v=>v.source_ref),...(d.audit_ref?[d.audit_ref]:[])]){if(refs.has(ref))fail.push("GOVERNANCE_REF_REUSED");refs.add(ref)}
  if(d.kind==="DELEGATE"&&d.round===2){if(runoffParents.has(d.parent_id))fail.push("DUPLICATE_RUNOFF");runoffParents.add(d.parent_id);const p=g.deliberations[d.parent_id];if(!isMap(p)||p.kind!=="DELEGATE"||p.round!==1||p.status!=="CLOSED"||p.result?.outcome!=="RUNOFF_REQUIRED"||JSON.stringify([...d.options].sort())!==JSON.stringify(p.result.runoff)||JSON.stringify([...d.roster].sort())!==JSON.stringify([...p.roster].sort())||utc(d.nominations_open_at)<utc(p.closed_at))fail.push("RUNOFF_PARENT")}
  else if(d.parent_id!==null)fail.push("DELIB_PARENT");
 }
 return [...new Set(fail)];
}
