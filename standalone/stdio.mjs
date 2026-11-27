import {createInterface} from "node:readline";
const token=process.env.CIV_TOKEN,url=new URL(process.env.CIV_MCP_URL??"http://127.0.0.1:8765/mcp");
if(!/^[a-f0-9]{64}$/.test(token??"")||url.protocol!=="http:"||!["127.0.0.1","localhost"].includes(url.hostname)||url.pathname!=="/mcp"||url.username||url.password||url.search||url.hash)throw Error("Configure local CIV_MCP_URL and CIV_TOKEN");
const rl=createInterface({input:process.stdin,crlfDelay:Infinity});
let version="2025-11-25";
for await(const line of rl){
 let q;
 try{
  if(Buffer.byteLength(line)>65536)throw Error("BODY_LIMIT");
  q=JSON.parse(line);
  const r=await fetch(url,{method:"POST",headers:{Authorization:"Bearer "+token,"Content-Type":"application/json",Accept:"application/json, text/event-stream","MCP-Protocol-Version":version},body:line,signal:AbortSignal.timeout(20000)});
  if(r.status===202)continue;
  if(!r.ok)throw Error("MCP_HTTP_"+r.status);
  const answer=await r.json();if(q.method==="initialize"&&answer.result?.protocolVersion)version=answer.result.protocolVersion;
  process.stdout.write(JSON.stringify(answer)+"\n");
 }catch{
  if(q&&Object.hasOwn(q,"id"))process.stdout.write(JSON.stringify({jsonrpc:"2.0",id:q.id,error:{code:-32603,message:"Local MCP transport failed"}})+"\n");
  else console.error("Local MCP transport failed");
 }
}
