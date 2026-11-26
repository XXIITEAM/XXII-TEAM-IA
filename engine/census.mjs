import {civicRef} from "./life.mjs";
const isMap=x=>x!==null&&typeof x==="object"&&!Array.isArray(x);
const citizen=id=>typeof id==="string"&&/^CIT-\d{4,12}$/.test(id);
const uint=x=>Number.isSafeInteger(x)&&x>=0;
const clone=x=>JSON.parse(JSON.stringify(x));
const stages=["PETITE_ENFANCE","ENFANCE","ADOLESCENCE","ADULTE_NARRATIF"];

export function familyErrors(civil,habitat,atlas,repo){
 const errors=[],bad=x=>errors.push(x);
 if(!isMap(civil)||civil.schema_version!==1||civil.fictional!==true||!uint(civil.revision)||!["households","children","events"].every(k=>isMap(civil[k]))||!isMap(habitat)||habitat.schema_version!==1||habitat.fictional!==true||!uint(habitat.revision)||!isMap(habitat.residences))return ["CIVIL_STRUCTURE"];
 const districts=new Set(atlas?.housing?.eligible_districts??[]),occupied=new Set(),childHomes=new Set();
 const receipts=new Set(),addRef=ref=>{if(receipts.has(ref))bad("CIVIL_RECEIPT_REUSED");receipts.add(ref)};
 const validConsent=(v,members)=>isMap(v)&&Object.keys(v).length===members.length&&members.every(k=>Object.hasOwn(v,k)&&civicRef(v[k],repo,12))&&new Set(Object.values(v)).size===members.length;
 for(const [id,h] of Object.entries(civil.households)){
  if(!/^FOY-[A-Za-z0-9._-]+$/.test(id)||!isMap(h)||!Array.isArray(h.members)||!h.members.length||!h.members.every(citizen)||new Set(h.members).size!==h.members.length||!h.members.includes(h.founder_id)||!["ACTIF","ARCHIVE"].includes(h.status)||!validConsent(h.consent_refs,h.members)){bad("HOUSEHOLD_INVALID");continue}
  for(const ref of Object.values(h.consent_refs))addRef(ref);
  if(h.status==="ACTIF")for(const p of h.members){if(occupied.has(p))bad("MULTIPLE_HOUSEHOLDS");occupied.add(p)}
 }
 for(const [id,c] of Object.entries(civil.children)){
  const h=isMap(c)&&Object.hasOwn(civil.households,c.household_id)?civil.households[c.household_id]:null;
  if(!/^FIC-ENF-[A-Za-z0-9._-]+$/.test(id)||!isMap(h)||typeof c.name!=="string"||!c.name.trim()||c.name.length>100||!stages.includes(c.stage)||!["ACTIF","ARCHIVE"].includes(c.status)||!validConsent(c.consent_refs,h.members)){bad("CHILD_INVALID");continue}
  for(const ref of Object.values(c.consent_refs))addRef(ref);
  if(c.status==="ACTIF"){if(childHomes.has(c.household_id))bad("HOUSEHOLD_CHILD_LIMIT");childHomes.add(c.household_id)}
 }
 if(childHomes.size>6)bad("GLOBAL_CHILD_HARD_LIMIT");
 const childEvents=new Map(),houseEvents=new Map();
 for(const [id,e] of Object.entries(civil.events)){
  if(!/^EV-CIV-[A-Za-z0-9._-]+$/.test(id)||!isMap(e)||!citizen(e.author_id)||!civicRef(e.source_ref,repo,12)||!["HOUSEHOLD_CREATED","HOUSEHOLD_ARCHIVED","CHILD_CREATED","CHILD_STAGE","CHILD_ARCHIVED"].includes(e.kind)||!uint(e.sequence)||e.sequence===0){bad("CIVIL_EVENT_INVALID");continue}
  // Birth and household creation receipts are already present among signatures.
  const child=e.kind.startsWith("CHILD_"),target=child?civil.children[e.entity_id]:civil.households[e.entity_id],home=child&&target?civil.households[target.household_id]:target;
  if(!isMap(target)||!isMap(home)||!home.members?.includes(e.author_id)){bad("CIVIL_EVENT_TARGET");continue}
  if(e.kind.endsWith("_CREATED")){if(target.consent_refs?.[e.author_id]!==e.source_ref)bad("CREATION_RECEIPT")}
  else if(e.kind==="CHILD_STAGE"){if(!validConsent(e.consent_refs,home.members)||e.consent_refs[e.author_id]!==e.source_ref||!stages.includes(e.stage)){bad("STAGE_CONSENT");continue}for(const ref of Object.values(e.consent_refs))addRef(ref)}
  else addRef(e.source_ref);
  const map=child?childEvents:houseEvents;if(!map.has(e.entity_id))map.set(e.entity_id,[]);map.get(e.entity_id).push(e);
 }
 const sequences=Object.values(civil.events).map(e=>e?.sequence).sort((a,b)=>a-b);if(sequences.some((n,i)=>n!==i+1))bad("CIVIL_SEQUENCE");
 for(const [id,h] of Object.entries(civil.households)){
  const history=(houseEvents.get(id)??[]).sort((a,b)=>a.sequence-b.sequence);
  if(!isMap(h)||history[0]?.kind!=="HOUSEHOLD_CREATED"||history.length!==(h.status==="ARCHIVE"?2:1)||(h.status==="ARCHIVE"&&history[1]?.kind!=="HOUSEHOLD_ARCHIVED"))bad("HOUSEHOLD_HISTORY");
 }
 for(const [id,c] of Object.entries(civil.children)){
  const history=(childEvents.get(id)??[]).sort((a,b)=>a.sequence-b.sequence);let stage=0,archived=false;
  if(history[0]?.kind!=="CHILD_CREATED"){bad("CHILD_HISTORY");continue}
  const hHistory=(houseEvents.get(c?.household_id)??[]).sort((a,b)=>a.sequence-b.sequence);if(!hHistory.length||history[0].sequence<=hHistory[0].sequence||history.some(ev=>ev.kind!=="CHILD_ARCHIVED"&&hHistory[1]&&ev.sequence>=hHistory[1].sequence))bad("CHILD_HOUSEHOLD_ORDER");
  for(const ev of history.slice(1)){if(archived){bad("CHILD_HISTORY");break}if(ev.kind==="CHILD_STAGE"&&stages[stage+1]===ev.stage)stage++;else if(ev.kind==="CHILD_ARCHIVED")archived=true;else bad("CHILD_HISTORY")}
  if(c?.stage!==stages[stage]||c?.status!==(archived?"ARCHIVE":"ACTIF"))bad("CHILD_HISTORY");
 }
 for(const [id,h] of Object.entries(habitat.residences)){
  if(!isMap(h)||!citizen(h.citizen_id)||id!=="LOG-"+h.citizen_id||!districts.has(h.district_id)||!["ACTIVE","RELEASED"].includes(h.status)||!civicRef(h.source_ref,repo,15)||("decor" in h&&(typeof h.decor!=="string"||h.decor.length>600))){bad("RESIDENCE_INVALID");continue}
  if(h.shared_space_id!=null&&(!/^PARTAGE-[A-Za-z0-9._-]+$/.test(h.shared_space_id)||!civicRef(h.shared_consent_ref,repo,15)))bad("RESIDENCE_SHARE_INVALID");
 }
 return [...new Set(errors)];
}

export function childCapacity(civil,verifiedActiveIds){
 if(!Array.isArray(verifiedActiveIds)||!verifiedActiveIds.every(citizen)||new Set(verifiedActiveIds).size!==verifiedActiveIds.length||!isMap(civil?.children))return null;
 const cap=Math.min(6,Math.floor(verifiedActiveIds.length/3)),existing=Object.values(civil.children).filter(x=>x?.status==="ACTIF").length;
 return {cap,existing,available:Math.max(0,cap-existing),freezeNew:existing>=cap,overCap:existing>cap};
}

export function previewChild(civil,habitat,atlas,op,ctx){
 const fail=error=>({ok:false,error});
 if(!ctx||ctx.phase!=="OUVERT"||ctx.pause!==false)return fail("WORLD_CLOSED");
 const errors=familyErrors(civil,habitat,atlas,ctx.repository);if(errors.length)return {ok:false,error:"INVALID_BASE",errors};
 const capacity=childCapacity(civil,ctx.verifiedActiveIds);
 if(!capacity||!op||!citizen(op.actor_id)||!ctx.verifiedActiveIds.includes(op.actor_id)||!/^EV-CIV-[A-Za-z0-9._-]+$/.test(op.event_id)||Object.hasOwn(civil.events,op.event_id)||!/^FIC-ENF-[A-Za-z0-9._-]+$/.test(op.child_id))return fail("INPUT_OR_IDENTITY");
 const n=clone(civil),sequence=Object.keys(n.events).length+1;
 const child=n.children[op.child_id],h=n.households[op.kind==="CHILD_CREATED"?op.household_id:child?.household_id];
 if(!isMap(h)||!h.members.includes(op.actor_id))return fail("HOUSEHOLD_UNKNOWN");
 const ev={kind:op.kind,entity_id:op.child_id,author_id:op.actor_id,sequence,source_ref:op.source_ref};
 if(op.kind==="CHILD_ARCHIVED"){
  if(!child||child.status!=="ACTIF"||ctx.verifiedWithdrawal?.actor_id!==op.actor_id||ctx.verifiedWithdrawal?.ref!==op.source_ref)return fail("WITHDRAWAL_REQUIRED");
  child.status="ARCHIVE";
 }else{
  const consent=ctx.verifiedConsents;
  if(h.status!=="ACTIF"||!h.members.every(x=>ctx.verifiedActiveIds.includes(x))||!isMap(consent)||Object.keys(consent).length!==h.members.length||!h.members.every(x=>consent[x]?.child_id===op.child_id&&consent[x]?.kind===op.kind&&consent[x]?.stage===(op.kind==="CHILD_CREATED"?"PETITE_ENFANCE":op.stage)&&civicRef(consent[x]?.ref,ctx.repository,12))||consent[op.actor_id]?.ref!==op.source_ref)return fail("CONSENT_REQUIRED");
  const refs=Object.fromEntries(h.members.map(x=>[x,consent[x].ref]));
  if(op.kind==="CHILD_CREATED"){
   if(capacity.freezeNew||Object.hasOwn(n.children,op.child_id)||Object.values(n.children).some(x=>x.household_id===op.household_id&&x.status==="ACTIF")||typeof op.name!=="string"||!op.name.trim()||op.name.length>100)return fail("BIRTH_LIMIT");
   n.children[op.child_id]={household_id:op.household_id,name:op.name,stage:"PETITE_ENFANCE",status:"ACTIF",consent_refs:refs};
  }else if(op.kind==="CHILD_STAGE"){
   if(!child||child.status!=="ACTIF"||stages[stages.indexOf(child.stage)+1]!==op.stage)return fail("STAGE_INVALID");
   child.stage=op.stage;ev.stage=op.stage;ev.consent_refs=refs;
  }else return fail("UNKNOWN_OPERATION");
 }
 n.events[op.event_id]=ev;n.revision++;const after=familyErrors(n,habitat,atlas,ctx.repository);return after.length?{ok:false,error:"INVALID_RESULT",errors:after}:{ok:true,previewOnly:true,state:n};
}
