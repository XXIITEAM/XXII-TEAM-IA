import {loadSnapshot} from "./snapshot.mjs";
import {civicChecks} from "./civic.mjs";
import {transitionErrors} from "./transitions.mjs";
const [main,before,after,mode]=process.argv.slice(2);
if(!main||!before||!after||mode!==undefined&&mode!=="--single-civic-commit"){console.error("Usage: node engine/diff.mjs <policy checkout> <before runtime> <after runtime> [--single-civic-commit]");process.exitCode=2;}else{try{
 const a=loadSnapshot(main,before),b=loadSnapshot(main,after),va=civicChecks(a),vb=civicChecks(b);
 const fail=va.ok&&vb.ok?transitionErrors(a,b,{singleCivicCommit:mode==="--single-civic-commit"}):["ENDPOINT_INVALID"];
 console.log(JSON.stringify({readOnly:true,ok:fail.length===0,fail,beforeValid:va.ok,afterValid:vb.ok,authorization:false,note:"Partial history checks; same policy required; no proof of actor, receipts, ancestry or CAS."},null,2));if(fail.length)process.exitCode=1;
}catch{console.error("Diff could not compare coherent local snapshots.");process.exitCode=2;}}
