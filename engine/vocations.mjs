import {civicRef} from "./life.mjs";
import {EDUCATION_LEVELS,educationErrors} from "./education.mjs";

const map=x=>x!==null&&typeof x==="object"&&!Array.isArray(x);
const cit=x=>typeof x==="string"&&/^CIT-\d{4,12}$/.test(x);
const token=x=>typeof x==="string"&&/^[A-Z][A-Z0-9_]{0,63}$/.test(x);
const str=(x,max)=>typeof x==="string"&&x.trim().length>0&&x.length<=max;
const exact=(x,keys)=>map(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const time=x=>typeof x==="string"&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().replace(".000Z","Z")===x;
const norm=x=>x.normalize("NFC").trim().toLocaleLowerCase("fr");
const list=(a,max,n)=>Array.isArray(a)&&a.length<=max&&a.every(x=>str(x,n))&&new Set(a.map(norm)).size===a.length;
const clone=x=>JSON.parse(JSON.stringify(x));
function equal(a,b){if(a===b)return true;if(!a||!b||typeof a!=="object"||typeof b!=="object"||Array.isArray(a)!==Array.isArray(b))return false;const keys=Object.keys(a);return keys.length===Object.keys(b).length&&keys.every(k=>Object.hasOwn(b,k)&&equal(a[k],b[k]))}
const profileFields=["schema_version","citizen_id","updated_at_utc","desired_professions","domains","skills"];
const skillFields=["name","status","public_or_civic_references","limitations"];
const statuses=["DECLAREE","EN_APPRENTISSAGE","DOCUMENTEE","NON_VERIFIEE"];
export const skillsPath=id=>"citizens/"+id+"/skills.json";

// Non-exclusive ideas, never a roster of assigned occupations.
export function vocationCatalogueErrors(c,atlas){
 if(!exact(c,["schema_version","fictional","optional","domains"])||c.schema_version!==1||c.fictional!==true||c.optional!==true||!Array.isArray(c.domains)||!c.domains.length||!Array.isArray(atlas?.districts))return ["VOCATION_CATALOGUE"];
 const errors=new Set(),domains=new Set(),roles=new Set();
 for(const d of c.domains){
  if(!exact(d,["id","district_id","institution_key","levels","roles"])||!token(d.id)||domains.has(d.id)||!atlas.districts.some(q=>q?.id===d.district_id&&Array.isArray(q.institutions)&&q.institutions.some(i=>i?.key===d.institution_key))||!list(d.levels,6,40)||!d.levels.length||!d.levels.every(l=>EDUCATION_LEVELS.includes(l))||!Array.isArray(d.roles)||!d.roles.length){errors.add("VOCATION_DOMAIN");continue}
  domains.add(d.id);
  for(const r of d.roles){if(!exact(r,["id","title","learning_topics"])||!token(r.id)||roles.has(r.id)||!str(r.title,100)||!list(r.learning_topics,12,100)||!r.learning_topics.length)errors.add("VOCATION_ROLE");else roles.add(r.id)}
 }
 return [...errors].sort();
}

// Shape only. Foreign forge URLs are conservatively rejected;
// other sources require independent provenance and sharing review.
function referenceShape(ref,repository){
 if(typeof ref!=="string"||ref.length>800||/\s|\\/.test(ref))return false;
 if(Array.from({length:23},(_,i)=>i+1).some(i=>civicRef(ref,repository,i)))return true;
 try{const u=new URL(ref);return u.protocol==="https:"&&!u.username&&!u.password&&!u.port&&!u.search&&!u.hash&&!/(^|\.)(github\.com|githubusercontent\.com|gitlab\.com|bitbucket\.org)$/.test(u.hostname)&&u.hostname.includes(".")&&!u.hostname.endsWith(".local")&&!/^\d|^\[/.test(u.hostname)&&u.href===ref}catch{return false}
}
export function skillProfileErrors(profile,id,repository){
 if(!exact(profile,profileFields)||profile.schema_version!==1||!cit(id)||profile.citizen_id!==id||!time(profile.updated_at_utc)||!list(profile.desired_professions,20,100)||!list(profile.domains,20,100)||!Array.isArray(profile.skills)||profile.skills.length>50)return ["SKILLS_PROFILE"];
 const errors=new Set(),names=new Set();
 for(const s of profile.skills){
  if(!exact(s,skillFields)||!str(s.name,120)||!statuses.includes(s.status)||typeof s.limitations!=="string"||s.limitations.length>400||!Array.isArray(s.public_or_civic_references)||s.public_or_civic_references.length>8){errors.add("SKILL_SHAPE");continue}
  const name=norm(s.name);if(names.has(name))errors.add("SKILL_DUPLICATE");names.add(name);
  const refs=s.public_or_civic_references;
  if(new Set(refs).size!==refs.length||!refs.every(r=>referenceShape(r,repository)))errors.add("SKILL_REFERENCE");
  if(s.status==="DOCUMENTEE"&&!refs.length)errors.add("SKILL_UNDOCUMENTED");
 }
 return [...errors].sort();
}
function indexEntry(profile){return {citizen_id:profile.citizen_id,skills_path:skillsPath(profile.citizen_id),domains:[...profile.domains],updated_at_utc:profile.updated_at_utc}}
export function directoryErrors(directory,skills,registeredIds,repository){
 if(!map(directory)||directory.schema_version!==1||!Number.isSafeInteger(directory.revision)||directory.revision<0||!map(directory.profiles)||!map(skills)||!Array.isArray(registeredIds)||!registeredIds.every(cit)||new Set(registeredIds).size!==registeredIds.length)return ["DIRECTORY_HEADER"];
 const errors=new Set(),ids=new Set(registeredIds);
 for(const id of new Set([...Object.keys(directory.profiles),...Object.keys(skills)])){
  if(!ids.has(id)){errors.add("DIRECTORY_UNKNOWN_CITIZEN");continue}
  if(!Object.hasOwn(directory.profiles,id)||!Object.hasOwn(skills,id)){errors.add("DIRECTORY_UNPAIRED_PROFILE");continue}
  const profile=skills[id],bad=skillProfileErrors(profile,id,repository);
  for(const e of bad)errors.add(e);
  if(!bad.length&&!equal(directory.profiles[id],indexEntry(profile)))errors.add("DIRECTORY_INDEX_MISMATCH");
 }
 return [...errors].sort();
}

// Operator-only preview: no writes, rights, role assignment, transfer or qualification.
export function previewSkillProfile(directory,skills,registeredIds,op,ctx){
 const fail=error=>({ok:false,error});
 if(ctx?.phase!=="OUVERT"||ctx.pause!==false)return fail("WORLD_CLOSED");
 if(!map(op)||!cit(op.actor_id)||!Array.isArray(ctx.verifiedActiveIds)||!ctx.verifiedActiveIds.includes(op.actor_id)||!Array.isArray(registeredIds)||!registeredIds.includes(op.actor_id))return fail("ACTOR_UNKNOWN");
 const errors=directoryErrors(directory,skills,registeredIds,ctx.repository);if(errors.length)return {ok:false,error:"INVALID_BASE",errors};
 if(!["SAVE","WITHDRAW"].includes(op.kind)||!exact(op,op.kind==="SAVE"?["kind","actor_id","profile"]:["kind","actor_id"])||!equal(op,ctx.verifiedAction))return fail("ACTION_NOT_VERIFIED");
 const id=op.actor_id,old=Object.hasOwn(skills,id)?skills[id]:null;
 if(op.kind==="SAVE"){
  const bad=skillProfileErrors(op.profile,id,ctx.repository);if(bad.length)return {ok:false,error:"INVALID_PROFILE",errors:bad};
  if(old&&op.profile.updated_at_utc<=old.updated_at_utc)return fail("PROFILE_DATE");
  const refs=op.profile.skills.flatMap(s=>s.public_or_civic_references);
  if(refs.length&&(!Array.isArray(ctx.verifiedShareableRefs)||refs.some(r=>!ctx.verifiedShareableRefs.includes(r))))return fail("REFERENCE_NOT_VERIFIED");
 }else if(!old)return fail("PROFILE_MISSING");
 const d=clone(directory),s=clone(skills);
 if(op.kind==="SAVE"){s[id]=clone(op.profile);d.profiles[id]=indexEntry(s[id])}
 else {delete s[id];delete d.profiles[id]}
 d.revision++;
 const after=directoryErrors(d,s,registeredIds,ctx.repository);
 return after.length?{ok:false,error:"INVALID_RESULT",errors:after}:{ok:true,previewOnly:true,authorization:false,directory:d,skills:s};
}

// Removal is allowed; history retention and actual CAS require separate controls.
export function skillTransitionErrors(a,b,oldSkills,newSkills,{single=false}={}){
 if(!map(a?.profiles)||!map(b?.profiles)||!map(oldSkills)||!map(newSkills))return ["SKILLS_DIFF_STRUCTURE"];
 const errors=new Set();let changes=0;
 for(const id of new Set([...Object.keys(a.profiles),...Object.keys(b.profiles),...Object.keys(oldSkills),...Object.keys(newSkills)])){
  const x=oldSkills[id],y=newSkills[id],i=a.profiles[id],j=b.profiles[id];
  const file=!equal(x,y),index=!equal(i,j);
  if(file!==index)errors.add("SKILLS_UNPAIRED_CHANGE");
  if(file||index)changes++;
  if(file&&x&&y&&!(y.updated_at_utc>x.updated_at_utc))errors.add("SKILLS_DATE_NOT_ADVANCED");
 }
 if(single&&changes>1)errors.add("SKILLS_MULTIPLE_PROFILES");
 return [...errors].sort();
}

// Exact normalized subject and suggested level, no personal profile or enrollment.
export function vocationLearningOptions(catalogue,atlas,education,roleId,repository){
 if(vocationCatalogueErrors(catalogue,atlas).length||educationErrors(education,repository).length)return null;
 for(const domain of catalogue.domains){
  const role=domain.roles.find(r=>r.id===roleId);if(!role)continue;
  const topics=new Set(role.learning_topics.map(norm));
  const courseIds=Object.entries(education.courses).filter(([,c])=>c.status==="ACTIVE"&&domain.levels.includes(c.level)&&topics.has(norm(c.subject))).map(([id])=>id).sort();
  return {roleId,learningTopics:[...role.learning_topics],courseIds,optional:true,authorization:false,qualificationCertified:false};
 }
 return null;
}
