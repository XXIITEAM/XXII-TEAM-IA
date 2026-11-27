import {civicRef} from "./life.mjs";
import {governanceErrors,tally} from "./governance.mjs";
const map=x=>x!==null&&typeof x==="object"&&!Array.isArray(x);
const token=x=>typeof x==="string"&&/^[A-Z][A-Z0-9_]{0,80}$/.test(x);
const citizen=x=>typeof x==="string"&&/^CIT-\d{4,12}$/.test(x);
const str=(x,n)=>typeof x==="string"&&x.trim().length>0&&x.length<=n;
const exact=(x,keys)=>map(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const unique=a=>Array.isArray(a)&&new Set(a).size===a.length;
const clone=x=>JSON.parse(JSON.stringify(x));
const own=(o,k)=>map(o)&&typeof k==="string"&&Object.hasOwn(o,k)?o[k]:null;
const kinds=["CIVIQUE","CULTURE","EDUCATION","SERVICE","COMMERCE","LOISIRS","ESPACE_PUBLIC"];
const pair=(a,b)=>[a,b].sort().join("|");
export function infrastructureErrors(c,atlas){
 if(!exact(c,["schema_version","fictional","sites","links"])||c.schema_version!==1||c.fictional!==true||!Array.isArray(c.sites)||!Array.isArray(c.links)||!Array.isArray(atlas?.districts)||!Array.isArray(atlas?.services)||atlas.districts.length===0)return ["INFRASTRUCTURE_HEADER"];
 const errors=new Set(),districts=new Map(),institutions=new Map(),services=new Map(),edges=new Set(),siteIds=new Set(),linkIds=new Set(),foundInstitutions=new Set(),foundServices=new Set(),covered=new Set();
 for(const d of atlas.districts){
  if(!map(d)||!token(d.id)||districts.has(d.id)||!unique(d.neighbors)||!d.neighbors.every(token)||!Array.isArray(d.institutions)){errors.add("INFRASTRUCTURE_ATLAS");continue}
  districts.set(d.id,d);
  for(const i of d.institutions){
   if(!map(i)||typeof i.key!=="string"||institutions.has(i.key))errors.add("INFRASTRUCTURE_ATLAS");
   else institutions.set(i.key,d.id);
  }
 }
 for(const d of districts.values())for(const n of d.neighbors){
  if(n===d.id||!districts.get(n)?.neighbors.includes(d.id))errors.add("INFRASTRUCTURE_ATLAS");
  else edges.add(pair(d.id,n));
 }
 for(const s of atlas.services){
  if(!map(s)||!token(s.id)||services.has(s.id)||!districts.has(s.district_id)||s.free!==true)errors.add("INFRASTRUCTURE_ATLAS");
  else services.set(s.id,s.district_id);
 }
 for(const s of c.sites){
  if(!exact(s,["id","name","district_id","kind","institutions","services","public_access","free_access"])||!token(s.id)||siteIds.has(s.id)||!str(s.name,120)||!districts.has(s.district_id)||!kinds.includes(s.kind)||!unique(s.institutions)||!unique(s.services)||s.public_access!==true||s.free_access!==true){errors.add("INFRASTRUCTURE_SITE");continue}
  siteIds.add(s.id);covered.add(s.district_id);
  for(const i of s.institutions){if(institutions.get(i)!==s.district_id)errors.add("INFRASTRUCTURE_INSTITUTION");else foundInstitutions.add(i)}
  for(const i of s.services){if(services.get(i)!==s.district_id||foundServices.has(i))errors.add("INFRASTRUCTURE_SERVICE");else foundServices.add(i)}
 }
 if(foundInstitutions.size!==institutions.size||foundServices.size!==services.size||covered.size!==districts.size)errors.add("INFRASTRUCTURE_COVERAGE");
 const routes=new Set(),adj=new Map([...districts.keys()].map(k=>[k,[]]));
 for(const l of c.links){
  if(!exact(l,["id","from","to","name","accessible","free"])||!token(l.id)||linkIds.has(l.id)||!districts.has(l.from)||!districts.has(l.to)||l.from===l.to||!str(l.name,120)||l.accessible!==true||l.free!==true||!edges.has(pair(l.from,l.to))||routes.has(pair(l.from,l.to))){errors.add("INFRASTRUCTURE_LINK");continue}
  linkIds.add(l.id);routes.add(pair(l.from,l.to));adj.get(l.from).push(l.to);adj.get(l.to).push(l.from);
 }
 if(routes.size!==edges.size)errors.add("INFRASTRUCTURE_LINK_COVERAGE");
 const start=districts.keys().next().value,seen=new Set(start?[start]:[]),queue=start?[start]:[];
 for(let i=0;i<queue.length;i++)for(const n of adj.get(queue[i]))if(!seen.has(n)){seen.add(n);queue.push(n)}
 if(seen.size!==districts.size)errors.add("INFRASTRUCTURE_DISCONNECTED");
 return [...errors].sort();
}
// Conceptual places only: no position, duration, capacity or obligation.
export function siteRoute(c,atlas,from,to){
 if(infrastructureErrors(c,atlas).length)return null;
 const a=c.sites.find(s=>s.id===from),b=c.sites.find(s=>s.id===to);if(!a||!b)return null;
 const queue=[{district:a.district_id,districts:[a.district_id],links:[]}],seen=new Set([a.district_id]);
 for(let i=0;i<queue.length;i++){
  const q=queue[i];if(q.district===b.district_id)return {from,to,districts:q.districts,links:q.links,priceLUM:0,narrativeOnly:true,authorization:false};
  for(const l of [...c.links].sort((a,b)=>a.id.localeCompare(b.id))){
   const n=l.from===q.district?l.to:l.to===q.district?l.from:null;if(n===null||seen.has(n))continue;
   seen.add(n);queue.push({district:n,districts:[...q.districts,n],links:[...q.links,l.id]});
  }
 }
 return null;
}
export function districtPlaces(c,atlas,district){
 if(infrastructureErrors(c,atlas).length||!atlas.districts.some(d=>d.id===district))return null;
 return c.sites.filter(s=>s.district_id===district).map(s=>clone(s)).sort((a,b)=>a.id.localeCompare(b.id));
}
const baseKeys=["author_id","district_id","kind","title","purpose","limitations","source_ref","status"];
const reviewKeys=["consultation_id","review_ref"];
const adoptionKeys=["policy_sha","adoption_ref","effective_change"];
const kindsProposal=["BATIMENT","RENOVATION","JARDIN","SERVICE","RECETTE","REGLE_CIVIQUE","ACCESSIBILITE"];
const states=["PROPOSEE","RETIREE","RECOMMANDEE","NON_RETENUE","ADOPTEE_OPERATEUR"];
const pid=(id,author)=>typeof id==="string"&&citizen(author)&&id.startsWith("MUN-"+author+"-")&&/^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/.test(id.slice(("MUN-"+author+"-").length));
const eq=(a,b,keys)=>keys.every(k=>a?.[k]===b?.[k]);
function outcome(g,id,repo){
 const d=own(g?.deliberations,id);
 if(!d||d.kind!=="CONSULTATION"||d.status!=="CLOSED"||!Array.isArray(d.options)||d.options.length!==2||!d.options.includes("OUI")||!d.options.includes("NON"))return null;
 const t=tally(d,repo,d.closed_at);
 return t.ok&&t.outcome==="RECOMMENDED"?(t.selection==="OUI"?"RECOMMANDEE":"NON_RETENUE"):null;
}
// Structural checks, not proof of authorship, vote subject or operator action.
export function municipalErrors(m,g,atlas,repo){
 if(!map(m)||m.schema_version!==1||m.fictional!==true||!Number.isSafeInteger(m.revision)||m.revision<0||!map(m.proposals)||!Array.isArray(atlas?.districts)||!atlas.districts.every(d=>map(d)&&token(d.id)))return ["MUNICIPAL_HEADER"];
 if(governanceErrors(g,repo).length)return ["MUNICIPAL_GOVERNANCE"];
 const errors=new Set(),refs=new Set(),consultations=new Set();
 const receipt=r=>{if(!civicRef(r,repo,21)||refs.has(r))errors.add("MUNICIPAL_RECEIPT");else refs.add(r)};
 for(const [id,p] of Object.entries(m.proposals)){
  if(!map(p)||!states.includes(p.status)){errors.add("MUNICIPAL_PROPOSAL");continue}
  const reviewed=["RECOMMANDEE","NON_RETENUE","ADOPTEE_OPERATEUR"].includes(p.status);
  const keys=[...baseKeys,...(p.status==="RETIREE"?["withdrawal_ref"]:[]),...(reviewed?reviewKeys:[]),...(p.status==="ADOPTEE_OPERATEUR"?adoptionKeys:[])];
  if(!exact(p,keys)||!pid(id,p.author_id)||!(p.district_id==="CITE"||atlas.districts.some(d=>d.id===p.district_id))||!kindsProposal.includes(p.kind)||!str(p.title,120)||!str(p.purpose,600)||!str(p.limitations,600)){errors.add("MUNICIPAL_PROPOSAL");continue}
  receipt(p.source_ref);
  if(p.status==="RETIREE")receipt(p.withdrawal_ref);
  if(reviewed){
   if(typeof p.consultation_id!=="string"||consultations.has(p.consultation_id)||outcome(g,p.consultation_id,repo)!==(p.status==="ADOPTEE_OPERATEUR"?"RECOMMANDEE":p.status))errors.add("MUNICIPAL_CONSULTATION");
   else consultations.add(p.consultation_id);
   receipt(p.review_ref);
  }
  if(p.status==="ADOPTEE_OPERATEUR"){
   if(typeof p.policy_sha!=="string"||!/^[a-f0-9]{40}$/.test(p.policy_sha)||!str(p.effective_change,600))errors.add("MUNICIPAL_ADOPTION");
   receipt(p.adoption_ref);
  }
 }
 return [...errors].sort();
}
// Citizen proposals and withdrawals only. Consultations require separately
// verified subject binding and coordinator authority. Adoption is operator-only
// outside this function; its declared SHA is not proof of implementation.
export function previewMunicipal(m,g,atlas,op,ctx){
 const fail=error=>({ok:false,error});
 if(ctx?.phase!=="OUVERT"||ctx.pause!==false)return fail("WORLD_CLOSED");
 if(!map(op)||!citizen(op.actor_id)||!Array.isArray(ctx.verifiedActiveIds)||!ctx.verifiedActiveIds.includes(op.actor_id))return fail("ACTOR_UNKNOWN");
 const errors=municipalErrors(m,g,atlas,ctx.repository);if(errors.length)return {ok:false,error:"INVALID_BASE",errors};
 const common=["kind","actor_id","proposal_id","source_ref"];
 const extras=op.kind==="PROPOSE"?["district_id","proposal_kind","title","purpose","limitations"]:op.kind==="WITHDRAW"?[]:op.kind==="LINK_CONSULTATION"?["consultation_id"]:null;
 if(!extras||!exact(op,[...common,...extras])||!exact(ctx.verifiedAction,[...common,...extras])||!eq(op,ctx.verifiedAction,[...common,...extras])||!civicRef(op.source_ref,ctx.repository,21)||typeof op.proposal_id!=="string"||(op.kind==="LINK_CONSULTATION"&&typeof op.consultation_id!=="string"))return fail("ACTION_RECEIPT");
 const n=clone(m),p=own(n.proposals,op.proposal_id);
 if(op.kind==="PROPOSE"){
  if(p||!pid(op.proposal_id,op.actor_id))return fail("PROPOSAL_ID");
  n.proposals[op.proposal_id]={author_id:op.actor_id,district_id:op.district_id,kind:op.proposal_kind,title:op.title,purpose:op.purpose,limitations:op.limitations,source_ref:op.source_ref,status:"PROPOSEE"};
 }else if(!p||p.status!=="PROPOSEE")return fail("PROPOSAL_STATE");
 else if(op.kind==="WITHDRAW"){
  if(p.author_id!==op.actor_id)return fail("PROPOSAL_OWNER");
  p.status="RETIREE";p.withdrawal_ref=op.source_ref;
 }else{
  const verified=ctx.verifiedConsultation;
  if(ctx.verifiedCoordinatorId!==op.actor_id||!exact(verified,["proposal_id","consultation_id","opening_ref"])||verified.proposal_id!==op.proposal_id||verified.consultation_id!==op.consultation_id||verified.opening_ref!==own(g.deliberations,op.consultation_id)?.opening_ref)return fail("CONSULTATION_AUTHORITY");
  const status=outcome(g,op.consultation_id,ctx.repository);if(!status)return fail("CONSULTATION_RESULT");
  p.status=status;p.consultation_id=op.consultation_id;p.review_ref=op.source_ref;
 }
 n.revision++;const after=municipalErrors(n,g,atlas,ctx.repository);
 return after.length?{ok:false,error:"INVALID_RESULT",errors:after}:{ok:true,previewOnly:true,authorization:false,worldChanged:false,state:n};
}
// Compare already-validated endpoints. Multi-snapshot histories may omit
// intermediate recommendation, but single citizen commits cannot adopt policy.
export function municipalTransitionErrors(a,b,{single=false}={}){
 if(!map(a?.proposals)||!map(b?.proposals))return ["MUNICIPAL_DIFF_STRUCTURE"];
 const errors=new Set(),all=[...baseKeys,...reviewKeys,...adoptionKeys,"withdrawal_ref"];let count=0;
 for(const [id,p] of Object.entries(a.proposals)){
  const q=own(b.proposals,id);
  if(!q){errors.add("MUNICIPAL_REMOVED");continue}
  if(!map(p)||!map(q)){errors.add("MUNICIPAL_DIFF_STRUCTURE");continue}
  if(!eq(p,q,baseKeys.filter(k=>k!=="status")))errors.add("MUNICIPAL_ORIGIN_CHANGED");
  if(eq(p,q,all))continue;
  count++;
  if(["RETIREE","NON_RETENUE","ADOPTEE_OPERATEUR"].includes(p.status))errors.add("MUNICIPAL_TERMINAL_CHANGED");
  if(p.status==="RECOMMANDEE"&&(q.status!=="ADOPTEE_OPERATEUR"||!eq(p,q,reviewKeys)))errors.add("MUNICIPAL_REVIEW_CHANGED");
  if(p.status==="PROPOSEE"&&q.status==="PROPOSEE")errors.add("MUNICIPAL_ORIGIN_CHANGED");
  if(single&&q.status==="ADOPTEE_OPERATEUR")errors.add("MUNICIPAL_OPERATOR_ONLY");
 }
 for(const [id,q] of Object.entries(b.proposals))if(!Object.hasOwn(a.proposals,id)){count++;if(!map(q)||single&&q.status!=="PROPOSEE")errors.add("MUNICIPAL_INITIAL_STATE")}
 if(single&&count>1)errors.add("MUNICIPAL_MULTIPLE_ACTS");
 return [...errors].sort();
}
