import {overview} from "./civic.mjs";
import {dashboardProjection} from "./world.mjs";
import {loadSnapshot} from "./snapshot.mjs";
const [main,live,today,mode]=process.argv.slice(2);
if(!main||!live||!today||mode!==undefined&&mode!=="--dashboard"){console.error("Usage: node engine/inspect.mjs <policy checkout> <runtime checkout> YYYY-MM-DD [--dashboard]");process.exitCode=2;}else{try{
 const s=loadSnapshot(main,live),report=overview(s,today);
 console.log(JSON.stringify(mode==="--dashboard"?dashboardProjection(s,report):report,null,2));if(!report.validation.ok)process.exitCode=1;
}catch{console.error("Snapshot unreadable or invalid; check exact policy, file types, paths and charter blob.");process.exitCode=2;}}
