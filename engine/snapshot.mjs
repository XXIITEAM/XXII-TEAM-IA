import {lstatSync,readFileSync,readdirSync,realpathSync} from "node:fs";
import {join,resolve} from "node:path";
import {createHash} from "node:crypto";
import {cardErrors} from "./admission.mjs";

const maxBytes=16*1024*1024;
function safePath(root,path){
 const parts=path.split("/");
 if(parts.some(p=>!p||p==="."||p===".."||! /^[A-Za-z0-9_.-]+$/.test(p)))throw Error("Invalid snapshot path");
 let cursor=root;
 for(const [i,p] of parts.entries()){
  cursor=join(cursor,p);
  const st=lstatSync(cursor);
  if(st.isSymbolicLink()||i<parts.length-1&&!st.isDirectory())throw Error("Unsafe snapshot path");
 }
 return cursor;
}
function bytes(root,path){
 const p=safePath(root,path),st=lstatSync(p);
 if(!st.isFile()||st.size>maxBytes)throw Error("Invalid snapshot file");
 return readFileSync(p);
}
export function loadSnapshot(policyPath,runtimePath){
 const main=realpathSync(resolve(policyPath)),live=realpathSync(resolve(runtimePath));
 if(main===live)throw Error("Policy and runtime must be distinct snapshots");
 const read=(root,path)=>JSON.parse(bytes(root,path).toString("utf8"));
 const routing=read(main,"TEAM_ROUTING.json"),control=read(live,"state/CONTROL.json");
 const charterBytes=bytes(main,"CONTRAT_IA.md");
 const charterBlob=createHash("sha1").update("blob "+charterBytes.length+"\0").update(charterBytes).digest("hex");
 if(charterBlob!==control.initial_charter_blob)throw Error("Charter bytes differ from CONTROL (check matching snapshots and LF checkout)");
 const registryPaths=Object.values(routing.society.registers);
 if(new Set(registryPaths).size!==registryPaths.length||registryPaths.some(p=>typeof p!=="string"||!/^society\/[A-Z_]+\.json$/.test(p)))throw Error("Invalid registry paths");
 const registries=Object.fromEntries(registryPaths.map(p=>[p,read(live,p)]));
 const citizenDir=safePath(live,"citizens");
 const registeredIds=[],cards={},skillsProfiles={};let cardShapeErrors=0,orphanSkills=0;
 for(const d of readdirSync(citizenDir,{withFileTypes:true})){
  if(!/^CIT-\d{4,12}$/.test(d.name))continue;
  if(!d.isDirectory()||d.isSymbolicLink())throw Error("Unsafe citizen directory");
  const dir=safePath(live,"citizens/"+d.name);
  const files=readdirSync(dir,{withFileTypes:true}),entry=files.find(f=>f.name==="identity.json"),skill=files.find(f=>f.name==="skills.json");
  if(!entry){if(skill)orphanSkills++;continue}
  if(!entry.isFile()||entry.isSymbolicLink())throw Error("Unsafe card file");
  const card=read(live,"citizens/"+d.name+"/identity.json");
  registeredIds.push(d.name);cards[d.name]=card;
  if(skill){if(!skill.isFile()||skill.isSymbolicLink())throw Error("Unsafe skills file");skillsProfiles[d.name]=read(live,"citizens/"+d.name+"/skills.json")}
  if(cardErrors(card,d.name,routing.installation.repository).length)cardShapeErrors++;
 }
 registeredIds.sort();
 return {routing,atlas:read(main,"world/ATLAS.json"),control,admissions:read(main,"config/ADMISSIONS.json"),identityTemplate:read(main,"templates/IDENTITY.template.json"),charter:charterBytes.toString("utf8"),charterBlob,civic:read(live,"state/CIVIC.json"),registries,identityCount:registeredIds.length,registeredIds,cards,cardShapeErrors,skillsProfiles,orphanSkills,vocationCatalogue:read(main,"world/VOCATIONS.json"),infrastructure:read(main,"world/INFRASTRUCTURE.json"),serviceCatalogue:read(main,"world/SERVICES.json"),productionCatalogue:read(main,"world/PRODUCTION.json")};
}
