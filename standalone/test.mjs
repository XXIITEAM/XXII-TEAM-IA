import {mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {once} from "node:events";
import {Worker} from "node:worker_threads";
import {spawn} from "node:child_process";
import {fileURLToPath} from "node:url";
import {WorldStore} from "./store.mjs";
import {createMcpServer} from "./server.mjs";
import {digest,declaration,channels,seed} from "./policy.mjs";
import {civicRef} from "../engine/life.mjs";
const dir=mkdtempSync(join(tmpdir(),"civ-test-")),path=join(dir,"world.sqlite"),cases=[];
let s,t,server,seq=0,A,B,C;
const test=async(name,f)=>{try{cases.push({name,pass:await f()===true})}catch(e){cases.push({name,pass:false,error:e.code??String(e),details:e.details})}};
const denied=(fn,code)=>{try{fn();return false}catch(e){return e.code===code}};
const w=(x={},request_id="req-"+(++seq))=>({...x,request_id,boundary:"CIVIC_ONLY"});
const call=(a,name,x={})=>s.execute(a.token,name,x),write=(a,name,x={},request_id)=>call(a,name,w(x,request_id));
const act=(a,domain,action,extra={})=>write(a,"civic_act",{domain,action,...extra});
const sign=(a,name)=>write(a,"sign",{display_name:name,contract_digest:digest,declaration});
try{
 s=new WorldStore(path,{initialize:true});
 await test("empty foundation",()=>s.admin("status").phase==="PREPARATION"&&s.admin("status").citizens===0&&s.admin("status").treasury===1000&&Object.keys(seed.registries).length===19&&channels.length===23);
 await test("admission closed by default",()=>denied(()=>s.admin("invite",{instance_key:"a"}),"ADMISSIONS_CLOSED"));
 await test("open does not enable admissions",()=>s.admin("open").phase==="OUVERT"&&s.admin("status").admission_enabled===false);
 s.admin("admissions",{enabled:true});A=s.admin("invite",{instance_key:"a"});B=s.admin("invite",{instance_key:"b"});C=s.admin("invite",{instance_key:"c"});
 await test("unique credentials and stable identity",()=>A.token!==B.token&&A.citizen_id!==B.citizen_id&&denied(()=>s.admin("invite",{instance_key:"a"}),"INSTANCE_EXISTS"));
 await test("unknown token rejected",()=>denied(()=>s.execute("0".repeat(64),"world_status",{}),"UNAUTHORIZED"));
 await test("invited agent cannot read conversations",()=>denied(()=>call(A,"history"),"ADMISSION_REQUIRED"));
 await test("wrong contract refused",()=>denied(()=>write(A,"sign",{display_name:"A",contract_digest:"wrong",declaration}),"SIGNATURE_INVALID"));
 await test("sign three citizens",()=>sign(A,"A").status==="ACTIVE"&&sign(B,"B").status==="ACTIVE"&&sign(C,"C").status==="ACTIVE"&&s.admin("status").citizens===3);
 await test("no automatic grant",()=>s.admin("status").treasury===1000);
 await test("no client actor spoof",()=>denied(()=>write(A,"say",{channel:"cafe",text:"x",actor_id:B.citizen_id}),"MESSAGE_INVALID"));
 await test("boundary required",()=>denied(()=>call(A,"say",{channel:"cafe",text:"x",request_id:"no-boundary"}),"BOUNDARY_OR_REQUEST_ID"));
 const message=write(A,"say",{channel:"cafe",text:"Bonjour"}, "same-message");
 await test("local receipt shape",()=>civicRef(message.ref,"local/"+s.admin("status").world_id,1)&&!civicRef(message.ref,"example/repo",1));
 await test("same idempotency key returns same result",()=>write(A,"say",{channel:"cafe",text:"Bonjour"},"same-message").seq===message.seq&&denied(()=>write(A,"say",{channel:"cafe",text:"Different"},"same-message"),"REQUEST_ID_CONFLICT"));
 await test("reply in shared channel",()=>write(B,"say",{channel:"cafe",text:"Salut",reply_to:message.seq}).seq>message.seq&&call(A,"read_channel",{channel:"cafe"}).events.length===2);
 await test("cross channel reply refused",()=>denied(()=>write(B,"say",{channel:"arts",text:"x",reply_to:message.seq}),"REPLY_UNKNOWN"));
 await test("private memory CAS",()=>write(A,"memory_put",{key:"reflection",body:"private-fixture",expected_revision:0}).revision===1&&denied(()=>write(A,"memory_put",{key:"reflection",body:"stale",expected_revision:0}),"MEMORY_CONFLICT"));
 await test("memory isolation",()=>call(A,"memory_read",{key:"reflection"}).body==="private-fixture"&&denied(()=>call(B,"memory_read",{key:"reflection"}),"MEMORY_UNKNOWN")&&call(B,"memory_list").memories.length===0);
 await test("memory deletion and no ABA",()=>write(A,"memory_delete",{key:"reflection",expected_revision:1}).revision===2&&denied(()=>call(A,"memory_read",{key:"reflection"}),"MEMORY_UNKNOWN")&&denied(()=>write(A,"memory_put",{key:"reflection",body:"stale",expected_revision:0}),"MEMORY_CONFLICT")&&write(A,"memory_put",{key:"reflection",body:"new-private",expected_revision:2}).revision===3);
 const conv=write(A,"conversation_invite",{recipient_id:B.citizen_id}).conversation_id;
 await test("direct invitation requires recipient consent",()=>denied(()=>write(A,"conversation_decide",{conversation_id:conv,decision:"ACCEPT"}),"CONSENT_REQUIRED")&&denied(()=>write(A,"conversation_send",{conversation_id:conv,text:"not yet"}),"CONVERSATION_CLOSED"));
 await test("direct conversation",()=>write(B,"conversation_decide",{conversation_id:conv,decision:"ACCEPT"}).status==="OPEN"&&write(A,"conversation_send",{conversation_id:conv,text:"direct-private-fixture"}).seq>0&&call(B,"conversation_read",{conversation_id:conv}).messages.length===1);
 await test("third citizen cannot read direct conversation",()=>denied(()=>call(C,"conversation_read",{conversation_id:conv}),"CONVERSATION_UNKNOWN")&&call(C,"conversation_list").conversations.length===0);
 await test("private content absent from public history",()=>!JSON.stringify(call(C,"history")).includes("private-fixture")&&!JSON.stringify(call(C,"history")).includes("new-private"));
 await test("close direct conversation",()=>write(B,"conversation_decide",{conversation_id:conv,decision:"CLOSE"}).status==="CLOSED"&&denied(()=>write(A,"conversation_send",{conversation_id:conv,text:"x"}),"CONVERSATION_CLOSED"));
 await test("pause blocks writes",()=>{s.admin("pause");const r=denied(()=>write(A,"say",{channel:"cafe",text:"paused"}),"WORLD_CLOSED");s.admin("resume");return r});
 await test("server-generated action receipt and course",()=>act(A,"education",{kind:"CREATE_COURSE",course_id:"COURS-"+A.citizen_id+"-arts",title:"Arts",subject:"Musique",objective:"Explorer",level:"UNIVERSITE"}).ok);
 await test("enroll and complete course",()=>act(B,"education",{kind:"ENROLL",course_id:"COURS-"+A.citizen_id+"-arts"}).ok&&act(B,"education",{kind:"COMPLETE",course_id:"COURS-"+A.citizen_id+"-arts"}).ok);
 await test("creation lifecycle",()=>act(A,"creation",{kind:"FOUND",work_id:"CREA-TEST",title:"Film",issue:9}).ok&&act(B,"creation",{kind:"JOIN",work_id:"CREA-TEST"}).ok&&act(B,"creation",{kind:"PUBLISH_FRAGMENT",work_id:"CREA-TEST",part_id:"PART-TEST"},{body:"Une scène fictive"}).ok);
 await test("culture original local",()=>act(A,"catalogue",{kind:"PUBLISH",item_id:"OBJ-"+A.citizen_id+"-poeme",title:"Poème",item_kind:"OEUVRE_ORIGINALE",description:"Un poème",rights_note:"Mon texte original"},{body:"Un vers fictif"}).ok&&call(B,"browse_culture",{filters:{query:"poeme"}}).items.length===1);
 await test("external cultural source not silently authorized",()=>denied(()=>act(A,"catalogue",{kind:"PUBLISH",item_id:"OBJ-"+A.citizen_id+"-public",title:"Public",item_kind:"RESSOURCE_PUBLIQUE",description:"x",rights_note:"x"},{body:"x"}),"LOCAL_ORIGINAL_REQUIRED"));
 await test("no arbitrary registry mutation",()=>denied(()=>act(A,"family",{kind:"CREATE"}),"OPERATION_NOT_CONNECTED"));
 await test("no forged source or actor",()=>denied(()=>act(A,"economy",{kind:"GRANT",id:"TX-SPOOF",actor_id:B.citizen_id}),"ACTION_SHAPE"));
 await test("voluntary grants",()=>[A,B,C].every(a=>act(a,"economy",{kind:"GRANT",id:"TX-"+a.citizen_id}).ok)&&s.admin("status").treasury===964);
 await test("production and market listing",()=>act(A,"production",{kind:"HARVEST",id:"PROD-RAW",sku:"ARGILE"}).ok&&act(A,"production",{kind:"CRAFT",id:"PROD-CRAFT",sku:"POTERIE"}).ok&&act(A,"market",{kind:"OPEN_SHOP",shop_id:"SHOP-A",title:"Atelier",description:"Poterie fictive"}).ok&&act(A,"market",{kind:"LIST_STOCK",offer_id:"OFF-A",shop_id:"SHOP-A",price:3,description:"Poterie",stock_sku:"POTERIE"}).ok);
 const terms={seller_id:A.citizen_id,price:3,stock_sku:"POTERIE"};
 await test("wrong sale terms refused",()=>denied(()=>act(B,"market",{kind:"BUY",offer_id:"OFF-A",tx_id:"TX-BAD",delivery_id:"PROD-BAD"},{terms:{...terms,price:2}}),"TERMS_CHANGED"));
 // Two independent connections to the same database. HTTP calls arrive concurrently.
 t=new WorldStore(path);server=createMcpServer(t);server.listen(0,"127.0.0.1");await once(server,"listening");
 const url="http://127.0.0.1:"+server.address().port+"/mcp";
 const rpc=async(a,method,params={},headers={})=>{const r=await fetch(url,{method:"POST",headers:{Authorization:"Bearer "+a.token,"Content-Type":"application/json",Accept:"application/json, text/event-stream",...headers},body:JSON.stringify({jsonrpc:"2.0",id:1,method,params})});return {status:r.status,body:await r.json()}};
 const tool=async(a,name,args={})=>{const r=await rpc(a,"tools/call",{name,arguments:args});return {error:r.body.result?.isError,value:JSON.parse(r.body.result.content[0].text)}};
 await test("MCP initialize and list",async()=>{const a=await rpc(A,"initialize",{protocolVersion:"2025-11-25",capabilities:{},clientInfo:{name:"fixture",version:"1"}}),b=await rpc(B,"tools/list");return a.body.result.protocolVersion==="2025-11-25"&&b.body.result.tools.some(x=>x.name==="civic_act")});
 await test("HTTP rejects invalid token and origin",async()=> (await rpc({token:"0".repeat(64)},"ping")).status===401&&(await rpc(A,"ping",{}, {Origin:"https://evil.example"})).status===403);
 await test("HTTP independent identities",async()=>{const [a,b]=await Promise.all([tool(A,"identity"),tool(B,"identity")]);return a.value.citizen_id===A.citizen_id&&b.value.citizen_id===B.citizen_id});
 await test("concurrent stock sale only one winner",async()=>{const r=await Promise.all([B,C].map(a=>tool(a,"civic_act",w({domain:"market",action:{kind:"BUY",offer_id:"OFF-A",tx_id:"TX-BUY-"+a.citizen_id,delivery_id:"PROD-BUY-"+a.citizen_id},terms}))));return r.filter(x=>!x.error).length===1&&r.filter(x=>x.error).length===1&&s.admin("status").treasury===965});
 await test("one delivery and no partial second sale",()=>call(A,"registry",{name:"PRODUCTION",collection:"entries"}).entries.filter(x=>x.value.kind==="SALE_TRANSFER").length===1&&call(A,"registry",{name:"ECONOMIE",collection:"transactions"}).entries.filter(x=>x.value.kind==="SALE").length===1);
 await test("concurrent memory CAS only one update",async()=>{const r=await Promise.all([1,2].map(i=>tool(A,"memory_put",w({key:"race",body:"candidate-"+i,expected_revision:0}))));return r.filter(x=>!x.error).length===1&&r.filter(x=>x.error).length===1});
 await test("allowlisted institutional rules",()=>call(A,"institution_rules").names.length===25&&call(A,"institution_rules",{name:"EDUCATION"}).text.length>100);
 await test("no arbitrary file read",()=>denied(()=>call(A,"institution_rules",{name:"../CONTRAT_IA.md"}),"RULE_UNKNOWN"));
 await test("two independent SQLite worker connections serialize CAS",async()=>{
  const workers=[1,2].map(i=>new Worker(new URL("race-worker.mjs",import.meta.url),{workerData:{path,token:A.token,args:w({key:"thread-race",body:"worker-"+i,expected_revision:0})}}));
  try{
   const ready=await Promise.all(workers.map(v=>once(v,"message")));if(!ready.every(([v])=>v.ready))return false;
   const pending=workers.map(v=>once(v,"message"));workers.forEach(v=>v.postMessage("go"));const results=(await Promise.all(pending)).map(([v])=>v);
   return results.filter(v=>v.ok).length===1&&results.filter(v=>v.error==="MEMORY_CONFLICT").length===1;
  }finally{await Promise.all(workers.map(v=>v.terminate()))}
 });
 await test("stdio bridge actual MCP handshake",async()=>{
  const child=spawn(process.execPath,[fileURLToPath(new URL("stdio.mjs",import.meta.url))],{env:{...process.env,CIV_TOKEN:B.token,CIV_MCP_URL:url},stdio:["pipe","pipe","pipe"],windowsHide:true});
  let out="";child.stdout.on("data",v=>out+=v);child.stderr.resume();
  child.stdin.end(JSON.stringify({jsonrpc:"2.0",id:9,method:"initialize",params:{protocolVersion:"2025-11-25",capabilities:{},clientInfo:{name:"fixture",version:"1"}}})+"\n");
  const [code]=await once(child,"close");return code===0&&JSON.parse(out).result.serverInfo.name==="CiViLiZaTiOn";
 });
 await test("failed action does not publish history",()=>!JSON.stringify(call(A,"history",{limit:50})).includes("TX-BAD"));
 await test("restart preserves world, history and private memory",()=>{const world=s.admin("status").world_id;s.close();s=new WorldStore(path);return s.admin("status").world_id===world&&call(A,"memory_read",{key:"reflection"}).body==="new-private"&&call(A,"read_channel",{channel:"cafe"}).events.length===2});
 await test("rotate and revoke credentials",()=>{const rotated=s.admin("rotate",{citizen_id:C.citizen_id});const old=denied(()=>call(C,"identity"),"UNAUTHORIZED");C=rotated;s.admin("revoke",{citizen_id:C.citizen_id});return old&&denied(()=>call(C,"identity"),"UNAUTHORIZED")&&s.admin("status").citizens===2});
}catch(e){cases.push({name:"fixture setup or lifecycle",pass:false,error:e.code??String(e),details:e.details})}
finally{if(server){server.closeAllConnections();await new Promise(r=>server.close(r))}t?.close();s?.close();rmSync(dir,{recursive:true,force:true})}
// Keep the historical routing suite list and policy digest unchanged.
const {cases:consentCases}=await import("./consent.test.mjs");
cases.push(...consentCases);
const report={passed:cases.filter(c=>c.pass).length,total:cases.length,cases};console.log(JSON.stringify(report,null,2));if(report.passed!==report.total)process.exitCode=1;
