import {integrityErrors} from "./integrity.mjs";
function integritySelftest(){
 const cases=[],test=(name,f)=>{try{cases.push({name,pass:f()===true})}catch(e){cases.push({name,pass:false,error:String(e)})}};
 const A="CIT-9001",B="CIT-9002",base={registeredIds:[],identityCount:0,cardShapeErrors:0,routing:{installation:{repository:"example/civ"},charter:{version:"3.0"},world:{simulation:{version:"0.5"}},channels:{a:{}}},control:{installation:"example/civ",phase:"PREPARATION",pause:false,admission_enabled:false,opening_date_local:null,charter_version:"3.0",simulation_version:"0.5",institution_count:1},registries:{"society/ECONOMIE.json":{revision:0,wallets:{}},"society/ANNUAIRE.json":{revision:0,profiles:{}},example:{revision:0,entries:{}}},civic:{offices:{coordinator:null,deputy:null,procedure_auditor:null}}};
 const copy=x=>JSON.parse(JSON.stringify(x)),err=x=>integrityErrors(x);
 const open=copy(base);open.registeredIds=[A,B];open.identityCount=2;open.control.phase="OUVERT";open.control.admission_enabled=true;open.control.opening_date_local="2026-11-27";
 test("closed empty foundation",()=>err(base).length===0);
 test("open world card index",()=>err(open).length===0);
 test("duplicate ID",()=>err({...open,registeredIds:[A,A]}).includes("LOCAL_CARD_INDEX"));
 test("count mismatch",()=>err({...open,identityCount:1}).includes("LOCAL_CARD_INDEX"));
 test("bad card shape",()=>err({...open,cardShapeErrors:1}).includes("LOCAL_CARD_SHAPE"));
 test("unregistered author",()=>{const n=copy(open);n.registries.example.entries.x={author_id:"CIT-9999"};return err(n).includes("UNKNOWN_CITIZEN_REFERENCE")});
 test("valid author",()=>{const n=copy(open);n.registries.example.entries.x={author_id:A};return err(n).length===0});
 test("not scan free narrative",()=>{const n=copy(open);n.registries.example.entries.x={text:"CIT-9999"};return err(n).length===0});
 test("child not actual citizen",()=>{const n=copy(open);n.registries.example.entries.x={recipient_id:"FIC-ENF-A"};return err(n).includes("UNKNOWN_CITIZEN_REFERENCE")});
 test("frozen roster known IDs",()=>{const n=copy(open);n.registries.example.entries.x={roster:[A,B]};return err(n).length===0});
 test("unknown consent key",()=>{const n=copy(open);n.registries.example.entries.x={consent_refs:{"CIT-9999":"link"}};return err(n).includes("UNKNOWN_CITIZEN_REFERENCE")});
 test("unregistered wallet",()=>{const n=copy(open);n.registries["society/ECONOMIE.json"].wallets["CIT-9999"]={balance:1};return err(n).includes("UNKNOWN_CITIZEN_REFERENCE")});
 test("invalid office",()=>{const n=copy(open);n.civic.offices.coordinator="CIT-9999";return err(n).includes("OFFICE_REFERENCE")});
 test("two offices same ID",()=>{const n=copy(open);n.civic.offices.coordinator=A;n.civic.offices.deputy=A;return err(n).includes("OFFICE_REFERENCE")});
 test("wrong policy version",()=>err({...open,control:{...open.control,charter_version:"2.9"}}).includes("CONTROL_INCONSISTENT"));
 test("incorrect phase",()=>err({...open,control:{...open.control,phase:"UNKNOWN"}}).includes("CONTROL_INCONSISTENT"));
 test("preparation with admission open",()=>err({...base,control:{...base.control,admission_enabled:true}}).includes("PREMATURE_OPENING"));
 test("invalid opening date",()=>err({...open,control:{...open.control,opening_date_local:"2026-02-30"}}).includes("OPEN_DATE"));
 test("invalid revision",()=>{const n=copy(base);n.registries.example.revision=-1;return err(n).includes("REGISTRY_REVISION")});
 return {passed:cases.filter(x=>x.pass).length,total:cases.length,cases};
}
const report=integritySelftest();console.log(JSON.stringify(report,null,2));if(report.passed!==report.total)process.exitCode=1;
