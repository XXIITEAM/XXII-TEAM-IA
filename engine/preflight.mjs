import {loadSnapshot} from "./snapshot.mjs";
import {civicChecks} from "./civic.mjs";
import {assessAdmission} from "./admission.mjs";
const [main,live,asOf]=process.argv.slice(2);
if(!main||!live||!asOf){console.error("Usage: node engine/preflight.mjs <policy checkout> <runtime checkout> UTC_TIMESTAMP");process.exitCode=2;}else{try{
 const s=loadSnapshot(main,live),local=civicChecks(s),assessment=assessAdmission(s.admissions,s.cards,s.control,{repository:s.routing.installation.repository,version:s.routing.charter.version,charterBlob:s.charterBlob},asOf);
 const localChecksOk=local.ok&&assessment.ok;
 const report={readOnly:true,phase:s.control.phase,localChecksOk,localFoundationChecksOk:localChecksOk&&s.control.phase==="PREPARATION",validation:local,admissionCounts:assessment.counts??null,admissionError:assessment.error??null,remoteReceiptsVerified:false,permissionsVerified:false,openingAuthorized:false,note:"Local structural validation only; no remote receipt, access, or opening authorization."};
 console.log(JSON.stringify(report,null,2));if(!localChecksOk)process.exitCode=1;
}catch{console.error("Preflight could not read a coherent local snapshot.");process.exitCode=2;}}
