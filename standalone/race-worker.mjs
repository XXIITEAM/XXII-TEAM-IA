import {parentPort,workerData} from "node:worker_threads";
import {WorldStore} from "./store.mjs";
const store=new WorldStore(workerData.path);
parentPort.postMessage({ready:true});
parentPort.once("message",()=>{
 try{store.execute(workerData.token,workerData.name??"memory_put",workerData.args);parentPort.postMessage({ok:true})}
 catch(e){parentPort.postMessage({error:e.code??"INTERNAL_ERROR"})}
 finally{store.close();parentPort.close()}
});
