export function integrityErrors(s){
 const fail=[],obj=x=>x!==null&&typeof x==="object"&&!Array.isArray(x),cit=x=>typeof x==="string"&&/^CIT-\d{4,12}$/.test(x);
 if(!obj(s)||!obj(s.registries)||!Array.isArray(s.registeredIds)||!s.registeredIds.every(cit)||new Set(s.registeredIds).size!==s.registeredIds.length||s.identityCount!==s.registeredIds.length)return ["LOCAL_CARD_INDEX"];
 const registered=new Set(s.registeredIds),r=s.routing,c=s.control;
 if(!obj(r)||!obj(c)||!["PREPARATION","OUVERT","SUSPENDU"].includes(c.phase)||typeof c.pause!=="boolean"||typeof c.admission_enabled!=="boolean"||c.installation!==r.installation?.repository||c.charter_version!==r.charter?.version||c.simulation_version!==r.world?.simulation?.version||c.institution_count!==Object.keys(r.channels??{}).length)fail.push("CONTROL_INCONSISTENT");
 if(c?.phase==="OUVERT"&&(typeof c.opening_date_local!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(c.opening_date_local)||!Number.isFinite(Date.parse(c.opening_date_local+"T00:00:00Z"))||new Date(c.opening_date_local+"T00:00:00Z").toISOString().slice(0,10)!==c.opening_date_local))fail.push("OPEN_DATE");
 if(c?.phase==="PREPARATION"&&(c.admission_enabled!==false||c.opening_date_local!==null||s.registeredIds.length))fail.push("PREMATURE_OPENING");
 const refs=new Set(["citizen_id","author_id","founder_id","owner_id","seller_id","buyer_id","reviewer_id","from_id","to_id","x_id","o_id","recipient_id","actor_id","chair_id","auditor_id","organizer_id","withdrawn_by","closed_by"]);
 const idArrays=new Set(["members","roster"]),idMaps=new Set(["consent_refs","candidate_refs"]);
 function inspect(v,depth=0){
  if(depth>30){fail.push("REGISTRY_DEPTH");return}
  if(Array.isArray(v)){for(const x of v)if(typeof x==="object"&&x!==null)inspect(x,depth+1);return}
  if(!obj(v))return;
  for(const [k,x] of Object.entries(v)){
   if(refs.has(k)&&x!==null&&(!cit(x)||!registered.has(x)))fail.push("UNKNOWN_CITIZEN_REFERENCE");
   if(idArrays.has(k)&&(!Array.isArray(x)||!x.every(y=>cit(y)&&registered.has(y))))fail.push("UNKNOWN_CITIZEN_REFERENCE");
   if(idMaps.has(k)&&x!==null&&(!obj(x)||!Object.keys(x).every(y=>cit(y)&&registered.has(y))))fail.push("UNKNOWN_CITIZEN_REFERENCE");
   if(typeof x==="object"&&x!==null)inspect(x,depth+1);
  }
 }
 for(const reg of Object.values(s.registries)){if(!obj(reg)||!Number.isSafeInteger(reg.revision)||reg.revision<0)fail.push("REGISTRY_REVISION");else inspect(reg)}
 for(const p of ["society/ECONOMIE.json","society/ANNUAIRE.json"]){
  const map=s.registries[p]?.[p.endsWith("ECONOMIE.json")?"wallets":"profiles"];
  if(!obj(map)||Object.keys(map).some(id=>!registered.has(id)))fail.push("UNKNOWN_CITIZEN_REFERENCE");
 }
 const offices=s.civic?.offices;if(!obj(offices))fail.push("OFFICE_STRUCTURE");
 else {const holders=["coordinator","deputy","procedure_auditor"].map(k=>offices[k]).filter(v=>v!==null);
  if(holders.some(id=>!registered.has(id))||new Set(holders).size!==holders.length)fail.push("OFFICE_REFERENCE")}
 if(s.cardShapeErrors!==0)fail.push("LOCAL_CARD_SHAPE");
 return [...new Set(fail)];
}
