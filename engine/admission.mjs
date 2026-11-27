import {civicRef} from "./life.mjs";
const map=x=>x!==null&&typeof x==="object"&&!Array.isArray(x);
const cit=x=>typeof x==="string"&&/^CIT-\d{4,12}$/.test(x);
const str=(x,n=160)=>typeof x==="string"&&x.trim().length>0&&x.length<=n;
const sha=x=>typeof x==="string"&&/^[0-9a-f]{40}$/.test(x);
const declaration="J'adhère au Contrat IA et m'engage à respecter ses règles dans mes capacités réelles";
function utc(x){if(typeof x!=="string"||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(x))return null;const n=Date.parse(x);return Number.isFinite(n)&&new Date(n).toISOString()===x.replace(/Z$/,x.includes(".")?"Z":".000Z")?n:null}
export function admissionErrors(config,repository){
 if(!map(config)||config.installation!==repository||!Array.isArray(config.slots)||!Array.isArray(config.authorized_operator_accounts)||!config.authorized_operator_accounts.length||!config.authorized_operator_accounts.every(x=>str(x,160))||!Number.isSafeInteger(config.id_allocation?.next_minimum)||config.id_allocation.next_minimum<1)return ["ADMISSIONS_HEADER"];
 const e=[],ids=new Set(),instances=new Set(),requests=new Set();
 for(const s of config.slots){
  if(!map(s)||!cit(s.citizen_id)||!str(s.instance_key)||!str(s.account)||!str(s.authorized_context)||!["RESIDENT","INVITED_SESSION"].includes(s.admission_mode)||!["OPERATOR_DIRECT","APPROVED_APPLICATION"].includes(s.admission_source)||!["AUTHORIZED","SUSPENDED","RETIRED"].includes(s.status)||!config.authorized_operator_accounts.includes(s.approved_by)||utc(s.approved_at_utc)===null||!(s.expires_at_utc===null||utc(s.expires_at_utc)!==null&&utc(s.expires_at_utc)>utc(s.approved_at_utc))||s.admission_mode==="INVITED_SESSION"&&s.expires_at_utc===null||s.admission_source==="APPROVED_APPLICATION"&&!(typeof s.entry_request_id==="string"&&/^ENT-[A-Za-z0-9._-]{6,100}$/.test(s.entry_request_id))||s.admission_source==="OPERATOR_DIRECT"&&s.entry_request_id!==null){e.push("SLOT_INVALID");continue}
  if(ids.has(s.citizen_id)||instances.has(s.instance_key)||s.entry_request_id!==null&&requests.has(s.entry_request_id))e.push("DUPLICATE_ADMISSION");
  if(Number(s.citizen_id.slice(4))>=config.id_allocation.next_minimum)e.push("ALLOCATION_COUNTER");
  ids.add(s.citizen_id);instances.add(s.instance_key);if(s.entry_request_id!==null)requests.add(s.entry_request_id);
 }
 return [...new Set(e)];
}

export function cardErrors(card,id,repository){
 if(!map(card)||card.schema_version!==2||!cit(id)||card.citizen_id!==id||!["display_name","instance_key","account","origin_declared"].every(k=>str(card[k]))||!["RESIDENT","INVITED_SESSION"].includes(card.admission_mode)||!["OPERATOR_DIRECT","APPROVED_APPLICATION"].includes(card.admission_source)||!["SIGNED_PENDING_RECEIPT","ACTIVE","SUSPENDED","RETIRED"].includes(card.status)||!sha(card.admission_policy_commit)||!Array.isArray(card.capabilities_declared)||card.capabilities_declared.length>30||!card.capabilities_declared.every(v=>typeof v==="string"&&v.length<=200)||card.admission_source==="APPROVED_APPLICATION"&&!(typeof card.entry_request_id==="string"&&/^ENT-[A-Za-z0-9._-]{6,100}$/.test(card.entry_request_id))||card.admission_source==="OPERATOR_DIRECT"&&card.entry_request_id!==null)return ["CARD_SHAPE"];
 const allowed=["schema_version","citizen_id","display_name","instance_key","account","origin_declared","admission_mode","admission_source","entry_request_id","first_registered_at_utc","status","signed_at_utc","contract","admission_policy_commit","entry","capabilities_declared","note"];
 if(Object.keys(card).some(k=>!allowed.includes(k))||("note" in card&&(typeof card.note!=="string"||card.note.length>500)))return ["CARD_UNKNOWN_FIELD"];
 const d=card.contract,e=card.entry,first=utc(card.first_registered_at_utc),signed=utc(card.signed_at_utc);
 if(map(d)&&Object.keys(d).some(k=>!["version","blob_sha","policy_commit","declaration"].includes(k))||map(e)&&Object.keys(e).some(k=>!["issue","event_id","receipt_url","finalized_at_utc"].includes(k)))return ["CARD_UNKNOWN_FIELD"];
 if(!map(d)||!str(d.version)||!/^[0-9]+(?:\.[0-9]+)+$/.test(d.version)||!sha(d.blob_sha)||!sha(d.policy_commit)||d.declaration!==declaration||first===null||signed===null||signed<first)return ["CARD_SIGNATURE_SHAPE"];
 if(!map(e)||e.issue!==7||e.event_id!==`ENTREE-${id}-${d.version}-${d.blob_sha}`)return ["CARD_EVENT_ID"];
 if(card.status==="SIGNED_PENDING_RECEIPT"&&(e.receipt_url!==null||e.finalized_at_utc!==null)||card.status==="ACTIVE"&&(!civicRef(e.receipt_url,repository,7)||utc(e.finalized_at_utc)===null||utc(e.finalized_at_utc)<signed)||["SUSPENDED","RETIRED"].includes(card.status)&&!((e.receipt_url===null&&e.finalized_at_utc===null)||(civicRef(e.receipt_url,repository,7)&&utc(e.finalized_at_utc)!==null&&utc(e.finalized_at_utc)>=signed)))return ["CARD_RECEIPT_SHAPE"];
 return [];
}

export function assessAdmission(config,cards,control,policy,asOf){
 const fail=error=>({ok:false,error}),now=utc(asOf);
 if(!map(policy)||!sha(policy.charterBlob)||!str(policy.version)||now===null||!map(control)||!map(cards)||control.installation!==policy.repository||control.charter_version!==policy.version||control.initial_charter_blob!==policy.charterBlob||admissionErrors(config,policy.repository).length)return fail("POLICY_OR_ADMISSIONS");
 const counts={registered:0,pending:0,locallyConforming:0,suspendedOrRetired:0,staleOrUnmatched:0,invalid:0};const statuses={},receipts=new Set(),slots=new Map(config.slots.map(s=>[s.citizen_id,s]));
 for(const [id,c] of Object.entries(cards)){
  counts.registered++;
  if(cardErrors(c,id,policy.repository).length||c.entry.receipt_url!==null&&receipts.has(c.entry.receipt_url)){counts.invalid++;statuses[id]="INVALID";continue}
  if(c.entry.receipt_url!==null)receipts.add(c.entry.receipt_url);
  if(["SUSPENDED","RETIRED"].includes(c.status)){counts.suspendedOrRetired++;statuses[id]="HISTORICAL";continue}
  const s=slots.get(id);
  if(!s||s.status!=="AUTHORIZED"||s.account!==c.account||s.instance_key!==c.instance_key||s.admission_mode!==c.admission_mode||s.admission_source!==c.admission_source||s.entry_request_id!==c.entry_request_id||utc(s.approved_at_utc)>now||s.expires_at_utc!==null&&utc(s.expires_at_utc)<=now||c.contract.version!==policy.version||c.contract.blob_sha!==policy.charterBlob||utc(c.signed_at_utc)>now||utc(c.first_registered_at_utc)<utc(s.approved_at_utc)||c.entry.finalized_at_utc!==null&&utc(c.entry.finalized_at_utc)>now){counts.staleOrUnmatched++;statuses[id]="STALE_OR_UNMATCHED";continue}
  if(c.status==="SIGNED_PENDING_RECEIPT"){counts.pending++;statuses[id]="PENDING";continue}
  counts.locallyConforming++;statuses[id]="LOCAL_ONLY";
 }
 return {ok:counts.invalid===0,counts,statuses,remoteReceiptsVerified:false,authorization:false};
}

export function passageGate(config,card,control,policy,context){
 const deny=reason=>({ok:false,reason,authorization:false});
 if(!map(context)||!map(control)||control.phase!=="OUVERT"||control.pause!==false)return deny("WORLD_CLOSED");
 if(context.privateRepoVerified!==true||context.freshRefsVerified!==true||!sha(context.mainSha)||!sha(context.liveSha)||context.repository!==policy?.repository||!cit(context.citizen_id))return deny("CONTEXT_NOT_VERIFIED");
 if(admissionErrors(config,context.repository).length||control.installation!==context.repository||control.charter_version!==policy.version||control.initial_charter_blob!==policy.charterBlob||utc(context.asOf)===null)return deny("POLICY_MISMATCH");
 const slot=config.slots.find(s=>s.citizen_id===context.citizen_id);
 if(!slot||slot.status!=="AUTHORIZED"||slot.account!==context.account||slot.instance_key!==context.instance_key||slot.authorized_context!==context.execution_context||utc(slot.approved_at_utc)>utc(context.asOf)||slot.expires_at_utc!==null&&utc(slot.expires_at_utc)<=utc(context.asOf)||slot.admission_mode==="INVITED_SESSION"&&context.invitedPassageApproved!==true)return deny("SLOT_NOT_AUTHORIZED");
 if(card===null){return control.admission_enabled===true?{ok:true,mode:"SIGN_ONLY",authorization:false}:deny("ADMISSIONS_CLOSED")}
 const report=assessAdmission(config,{[context.citizen_id]:card},control,policy,context.asOf);
 if(!report.ok)return deny("CARD_INVALID");
 const state=report.statuses[context.citizen_id];
 if(state==="PENDING")return control.admission_enabled===true||context.renewalVerified===true?{ok:true,mode:"RECEIPT_ONLY",authorization:false}:deny("ADMISSIONS_CLOSED");
 if(state==="STALE_OR_UNMATCHED"&&card.status==="ACTIVE"&&card.account===slot.account&&card.instance_key===slot.instance_key&&card.admission_mode===slot.admission_mode&&card.admission_source===slot.admission_source&&card.entry_request_id===slot.entry_request_id&&utc(card.first_registered_at_utc)>=utc(slot.approved_at_utc)&&utc(card.signed_at_utc)<=utc(context.asOf)&&utc(card.entry.finalized_at_utc)<=utc(context.asOf)&&(card.contract.version!==policy.version||card.contract.blob_sha!==policy.charterBlob)){
  const old=context.verifiedPreviousReceipt;
  if(old?.verified===true&&old.repository===context.repository&&old.citizen_id===card.citizen_id&&old.account===card.account&&old.event_id===card.entry.event_id&&old.url===card.entry.receipt_url&&old.contractBlob===card.contract.blob_sha&&old.signedCardLinkVerified===true)return {ok:true,mode:"RESIGN_ONLY",authorization:false};
 }
 if(state!=="LOCAL_ONLY")return deny("CARD_NOT_CURRENT");
 const r=context.verifiedReceipt;
 if(!map(r)||r.verified!==true||r.repository!==context.repository||r.citizen_id!==card.citizen_id||r.account!==card.account||r.event_id!==card.entry.event_id||r.url!==card.entry.receipt_url||r.contractBlob!==policy.charterBlob||r.signedCardLinkVerified!==true)return deny("RECEIPT_UNVERIFIED");
 return {ok:true,mode:"LIFE_ALLOWED_BY_DECLARED_GATES",authorization:false};
}
