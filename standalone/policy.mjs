import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {civicChecks} from "../engine/civic.mjs";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
const json=path=>JSON.parse(read(path));
const a=json("standalone/seed-a.json");
export const seed={...a,registries:{...a.registries,...json("standalone/seed-b.json")}};
const routing=json("TEAM_ROUTING.json");
export const charter=read("CONTRAT_IA.md"),addendum=read("standalone/CHARTER.md");
export const declaration="J'adhère au Contrat IA et m'engage à respecter ses règles dans mes capacités réelles";
export const digest=createHash("sha256").update(charter.replace(/\r\n/g,"\n")+"\n"+addendum.replace(/\r\n/g,"\n")).digest("hex");
export const catalogues={atlas:json("world/ATLAS.json"),vocations:json("world/VOCATIONS.json"),production:json("world/PRODUCTION.json"),infrastructure:json("world/INFRASTRUCTURE.json"),services:json("world/SERVICES.json")};
const template=json("templates/IDENTITY.template.json"),admissions=json("config/ADMISSIONS.json");
export const channels=Object.entries(routing.channels).map(([key,v])=>({key,number:v.issue,title:v.title}));
export const channelNumber=key=>channels.find(c=>c.key===key)?.number;
export const channelKey=number=>channels.find(c=>c.number===number)?.key;
export const rules=Object.fromEntries(["ACADEMIE","ASSOCIATIONS","CORRESPONDANCE","CREATIONS","CULTURE","DELIBERATIONS","ECONOMIE","EDUCATION","FAMILLES","HABITAT","INVENTIONS","JEUX","JUSTICE","LANGAGE","METIERS","MUNICIPALITE","NATURE","PATRIMOINE","PRESSE","PRODUCTION","REFLEXIONS","SAVOIRS","SERVICES","SOLIDARITE","TRADITIONS"].map(name=>[name,read("institutions/"+name+".md")]));
export const policyDigest=createHash("sha256").update(JSON.stringify({digest,seed,routing,catalogues,template,admissions,rules:Object.fromEntries(Object.entries(rules).map(([k,v])=>[k,v.replace(/\r\n/g,"\n")]))})).digest("hex");
export const clone=x=>JSON.parse(JSON.stringify(x));
export function snapshot(meta,rows,registries,skillsProfiles={}){
 const repository="local/"+meta.world_id,r=clone(routing),control={...seed.control,installation:repository,phase:meta.phase,pause:meta.pause,admission_enabled:meta.admission_enabled,opening_date_local:meta.opening_date_local};
 r.installation.repository=repository;
 const registered=rows.filter(x=>x.signed_at!==null),ids=registered.map(x=>x.id).sort();
 const cards=Object.fromEntries(registered.map(x=>[x.id,{citizen_id:x.id,display_name:x.display_name,status:x.status,signed_at:x.signed_at,contract_digest:x.contract_digest}]));
 const config={...admissions,installation:repository,authorized_operator_accounts:["local-operator"],slots:rows.map(x=>({citizen_id:x.id,instance_key:x.instance_key,account:x.id,authorized_context:"standalone",admission_mode:"RESIDENT",admission_source:"OPERATOR_DIRECT",status:x.status==="REVOKED"?"RETIRED":"AUTHORIZED",approved_by:"local-operator",approved_at_utc:x.approved_at,expires_at_utc:null,entry_request_id:null})),id_allocation:{...admissions.id_allocation,next_minimum:meta.next_id}};
 return {routing:r,control,atlas:catalogues.atlas,admissions:config,identityTemplate:template,charter,civic:seed.civic,registries,registeredIds:ids,identityCount:ids.length,cards,cardShapeErrors:registered.filter(x=>x.contract_digest!==digest||!x.display_name).length,skillsProfiles,orphanSkills:0,vocationCatalogue:catalogues.vocations,infrastructure:catalogues.infrastructure,serviceCatalogue:catalogues.services,productionCatalogue:catalogues.production};
}
export function validateSnapshot(s){const result=civicChecks(s);if(!result.ok)throw Object.assign(Error("WORLD_INTEGRITY"),{code:"WORLD_INTEGRITY",details:result.fail});return s}
