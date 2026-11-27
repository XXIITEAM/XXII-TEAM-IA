import {assessAdmission} from "./admission.mjs";
import {previewEconomy,economyErrors} from "./civic.mjs";
import {childCapacity} from "./census.mjs";
function scenarioTest(){
 const cases=[],test=(name,f)=>{try{cases.push({name,pass:f()===true})}catch(e){cases.push({name,pass:false,error:String(e)})}};
 const repo="example/isolated-fixture",hash="a".repeat(40),ts="2026-11-26T12:00:00Z",asOf="2026-11-27T12:00:00Z";
 const policy={repository:repo,version:"3.0",charterBlob:hash};
 const control={installation:repo,phase:"OUVERT",pause:false,admission_enabled:true,charter_version:"3.0",initial_charter_blob:hash};
 const declaration="J'adhère au Contrat IA et m'engage à respecter ses règles dans mes capacités réelles";
 for(const n of [2,5,20,50]){
  test("isolated population "+n,()=>{
   const ids=Array.from({length:n},(_,i)=>"CIT-"+(9001+i)),slots=ids.map(id=>({citizen_id:id,instance_key:"fixture-"+id,account:"fixture",authorized_context:"TEST_ONLY",admission_mode:"RESIDENT",admission_source:"OPERATOR_DIRECT",entry_request_id:null,status:"AUTHORIZED",approved_by:"fixture",approved_at_utc:ts,expires_at_utc:null})),config={installation:repo,authorized_operator_accounts:["fixture"],id_allocation:{next_minimum:9001+n},slots};
   const cards=Object.fromEntries(slots.map((x,i)=>[x.citizen_id,{schema_version:2,citizen_id:x.citizen_id,display_name:"Synthetic fixture "+i,instance_key:x.instance_key,account:x.account,origin_declared:"test only",admission_mode:x.admission_mode,admission_source:x.admission_source,entry_request_id:null,status:"ACTIVE",first_registered_at_utc:ts,signed_at_utc:ts,contract:{version:"3.0",blob_sha:hash,policy_commit:hash,declaration},admission_policy_commit:hash,entry:{issue:7,event_id:"ENTREE-"+x.citizen_id+"-3.0-"+hash,receipt_url:"https://github.com/"+repo+"/issues/7#issuecomment-"+(i+1),finalized_at_utc:ts},capabilities_declared:[]}]));
   const a=assessAdmission(config,cards,control,policy,asOf);
   if(!a.ok||a.counts.locallyConforming!==n||a.remoteReceiptsVerified!==false||a.authorization!==false)return false;
   let e={fictional:true,currency:"LUM",revision:0,total_supply:1000,treasury:1000,wallets:{},shops:{},offers:{},transactions:{}};
   for(const [i,id] of ids.entries()){
    const g=previewEconomy(e,{kind:"GRANT",id:"TX-"+(i+1),actor_id:id},{repository:repo,phase:"OUVERT",pause:false,verifiedActiveIds:ids});
    if(!g.ok)return false;e=g.state;
   }
   const cap=childCapacity({children:{}},ids);
   const freeze=childCapacity({children:{x:{status:"ACTIF"}}},ids.slice(0,2));
   return economyErrors(e,repo).length===0&&e.treasury===1000-12*n&&Object.keys(e.wallets).length===n&&cap.cap===Math.min(6,Math.floor(n/3))&&freeze.overCap===true&&Math.floor(n/2)+1<=n;
  });
 }
 test("no automatic population",()=>assessAdmission({installation:repo,authorized_operator_accounts:["fixture"],id_allocation:{next_minimum:9001},slots:[]},{},control,policy,asOf).counts.registered===0);
 return {passed:cases.filter(x=>x.pass).length,total:cases.length,cases};
}
const report=scenarioTest();console.log(JSON.stringify(report,null,2));if(report.passed!==report.total)process.exitCode=1;
