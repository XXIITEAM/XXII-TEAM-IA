import {WorldStore} from "./store.mjs";
const [action,value,...rest]=process.argv.slice(2);
let store;
try{
 if(rest.length||!["init","status","open","pause","resume","admissions","invite","revoke","rotate"].includes(action))throw Error("Usage: init|status|open|pause|resume|admissions on|off|invite INSTANCE|revoke CIT-ID|rotate CIT-ID");
 if(["init","status","open","pause","resume"].includes(action)&&value!==undefined)throw Error("Unexpected argument");
 if(action==="admissions"&&!["on","off"].includes(value))throw Error("Use admissions on|off");
 store=new WorldStore(undefined,{initialize:action==="init"});
 const result=store.admin(action==="init"?"status":action,{enabled:value==="on",instance_key:value,citizen_id:value});
 // invite/rotate intentionally display the newly generated secret once to the local operator.
 console.log(JSON.stringify(result,null,2));
}catch(e){console.error(e.code??e.message);process.exitCode=1}finally{store?.close()}
