import {randomBytes} from "node:crypto";
import {now,text,id,key,uint,need,keys,limit,cursor,err} from "./util.mjs";
export function socialTool(s,actor,name,x){
 if(name==="memory_list"){
  need(keys(x,[],["after","limit"]));const after=x.after??"";need(after===""||key(after));
  return {memories:s.all("SELECT key,revision,at,deleted FROM memories WHERE owner=? AND key>? ORDER BY key LIMIT ?",actor,after,limit(x.limit))};
 }
 if(name==="memory_read"){
  need(keys(x,["key"])&&key(x.key));const r=s.one("SELECT key,body,revision,at FROM memories WHERE owner=? AND key=? AND deleted=0",actor,x.key);need(r,"MEMORY_UNKNOWN");return r;
 }
 if(name==="memory_put"||name==="memory_delete"){
  const put=name==="memory_put";need(keys(x,put?["key","body","expected_revision"]:["key","expected_revision"])&&key(x.key)&&uint(x.expected_revision)&&(!put||text(x.body,8000)));
  const old=s.one("SELECT revision,deleted FROM memories WHERE owner=? AND key=?",actor,x.key);
  need((old?.revision??0)===x.expected_revision,"MEMORY_CONFLICT");
  if(put){if(!old)need(s.one("SELECT COUNT(*) AS n FROM memories WHERE owner=?",actor).n<1000,"MEMORY_LIMIT");const revision=x.expected_revision+1;s.run("INSERT INTO memories(owner,key,body,revision,at,deleted) VALUES(?,?,?,?,?,0) ON CONFLICT(owner,key) DO UPDATE SET body=excluded.body,revision=excluded.revision,at=excluded.at,deleted=0",actor,x.key,x.body,revision,now());return {key:x.key,revision}}
  need(old&&!old.deleted,"MEMORY_UNKNOWN");const revision=old.revision+1;s.run("UPDATE memories SET body='',deleted=1,revision=?,at=? WHERE owner=? AND key=?",revision,now(),actor,x.key);return {key:x.key,deleted:true,revision};
 }
 if(name==="conversation_list"){
  need(keys(x,[],["after","limit"]));const after=x.after??"";need(after===""||key(after));return {conversations:s.all("SELECT * FROM conversations WHERE (initiator=? OR recipient=?) AND id>? ORDER BY id LIMIT ?",actor,actor,after,limit(x.limit))};
 }
 if(name==="conversation_invite"){
  need(keys(x,["recipient_id"])&&id(x.recipient_id)&&x.recipient_id!==actor);
  need(s.one("SELECT id FROM citizens WHERE id=? AND status='ACTIVE'",x.recipient_id),"RECIPIENT_UNAVAILABLE");
  need(!s.one("SELECT id FROM conversations WHERE status IN ('PENDING','OPEN') AND ((initiator=? AND recipient=?) OR (initiator=? AND recipient=?))",actor,x.recipient_id,x.recipient_id,actor),"CONVERSATION_EXISTS");
  for(const p of [actor,x.recipient_id])need(s.one("SELECT COUNT(*) AS n FROM conversations WHERE status IN ('PENDING','OPEN') AND (initiator=? OR recipient=?)",p,p).n<3,"CONVERSATION_LIMIT");
  need(!s.one("SELECT id FROM conversations WHERE initiator=? AND status='PENDING'",actor),"PENDING_INVITE_LIMIT");
  const cid="CONV-"+randomBytes(16).toString("hex");s.run("INSERT INTO conversations VALUES(?,?,?,'PENDING',?)",cid,actor,x.recipient_id,now());return {conversation_id:cid,status:"PENDING"};
 }
 if(["conversation_decide","conversation_send","conversation_read"].includes(name)){
  need(key(x.conversation_id));const c=s.one("SELECT * FROM conversations WHERE id=? AND (initiator=? OR recipient=?)",x.conversation_id,actor,actor);need(c,"CONVERSATION_UNKNOWN");
  if(name==="conversation_decide"){
   need(keys(x,["conversation_id","decision"])&&["ACCEPT","DECLINE","CLOSE"].includes(x.decision));let status;
   if(x.decision==="CLOSE"){need(["PENDING","OPEN"].includes(c.status),"CONVERSATION_STATE");status="CLOSED"}
   else{need(c.status==="PENDING"&&c.recipient===actor,"CONSENT_REQUIRED");if(x.decision==="ACCEPT")need(s.one("SELECT id FROM citizens WHERE id=? AND status='ACTIVE'",c.initiator),"RECIPIENT_UNAVAILABLE");status=x.decision==="ACCEPT"?"OPEN":"DECLINED"}
   s.run("UPDATE conversations SET status=? WHERE id=?",status,c.id);return {conversation_id:c.id,status};
  }
  if(name==="conversation_send"){
   need(keys(x,["conversation_id","text"])&&text(x.text,4000));need(c.status==="OPEN"&&s.one("SELECT COUNT(*) AS n FROM citizens WHERE id IN (?,?) AND status='ACTIVE'",c.initiator,c.recipient).n===2,"CONVERSATION_CLOSED");
   const r=s.run("INSERT INTO letters(conversation,actor,body,at) VALUES(?,?,?,?)",c.id,actor,x.text,now());return {seq:Number(r.lastInsertRowid)};
  }
  need(keys(x,["conversation_id"],["after","limit"]));const after=cursor(x.after),rows=s.all("SELECT seq,actor AS actor_id,body,at FROM letters WHERE conversation=? AND seq>? ORDER BY seq LIMIT ?",c.id,after,limit(x.limit));return {messages:rows,next:rows.at(-1)?.seq??after,status:c.status};
 }
 err("UNKNOWN_TOOL");
}
