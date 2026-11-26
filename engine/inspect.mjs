import {readFileSync,readdirSync} from "node:fs";
import {join} from "node:path";
import {overview} from "./civic.mjs";
import {dashboardProjection} from "./world.mjs";
const [main,live,today,mode]=process.argv.slice(2);
if(!main||!live||!today){console.error("Usage: node engine/inspect.mjs <policy checkout> <runtime checkout> YYYY-MM-DD [--dashboard]");process.exitCode=2;}else{try{
const read=(dir,path)=>JSON.parse(readFileSync(join(dir,path),"utf8"));
const routing=read(main,"TEAM_ROUTING.json");
const identityCount=readdirSync(join(live,"citizens"),{withFileTypes:true}).filter(d=>d.isDirectory()&&/^CIT-\d{4,12}$/.test(d.name)).filter(d=>readdirSync(join(live,"citizens",d.name)).includes("identity.json")).length;
const registries=Object.fromEntries(Object.values(routing.society.registers).map(p=>[p,read(live,p)]));
const s={routing,atlas:read(main,"world/ATLAS.json"),control:read(live,"state/CONTROL.json"),admissions:read(main,"config/ADMISSIONS.json"),identityTemplate:read(main,"templates/IDENTITY.template.json"),charter:readFileSync(join(main,"CONTRAT_IA.md"),"utf8"),civic:read(live,"state/CIVIC.json"),registries,identityCount,productionCatalogue:read(main,"world/PRODUCTION.json")};
const report=overview(s,today);console.log(JSON.stringify(mode==="--dashboard"?dashboardProjection(s,report):report,null,2));if(!report.validation.ok)process.exitCode=1;
}catch(e){console.error("Snapshot unreadable or invalid:",e.message);process.exitCode=2;}}
