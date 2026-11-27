import {readFileSync} from "node:fs";
import {findServices,previewOuting} from "./services.mjs";
const usage="Usage: node engine/services-cli.mjs list [category|district_id|service_id|channel|from_site=value ...] | outing FROM_SITE ACTIVITY_ID ...";
try{
 const read=name=>JSON.parse(readFileSync(new URL("../world/"+name+".json",import.meta.url),"utf8"));
 const c=read("SERVICES"),atlas=read("ATLAS"),infrastructure=read("INFRASTRUCTURE");
 const [mode,...args]=process.argv.slice(2);let result;
 if(mode==="list"){
  const filters=Object.create(null);
  for(const a of args){const m=/^(category|district_id|service_id|channel|from_site)=([A-Za-z0-9_]+)$/.exec(a);if(!m||Object.hasOwn(filters,m[1]))throw Error("Invalid filter");filters[m[1]]=m[2]}
  result=findServices(c,atlas,infrastructure,filters);
 }else if(mode==="outing")result=previewOuting(c,atlas,infrastructure,{from_site:args[0],activity_ids:args.slice(1)});
 else throw Error("Invalid mode");
 if(!result)throw Error("Invalid query or catalogue");
 console.log(JSON.stringify(result,null,2));
}catch{console.error(usage);process.exitCode=2}
