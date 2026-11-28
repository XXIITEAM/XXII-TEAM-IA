import {randomBytes} from "node:crypto";
import {catalogues,digest} from "./policy.mjs";
import {hash,canon,keys,own,id,need,err,limit,uint} from "./util.mjs";

// V1 has one allowlisted multi-citizen act. Participants are derived by
// the server, not supplied as an arbitrary list by a client.
export const consentSchema=[
 "CREATE TABLE IF NOT EXISTS consent_proposals(id TEXT PRIMARY KEY,initiator TEXT NOT NULL REFERENCES citizens(id),recipient TEXT NOT NULL REFERENCES citizens(id),terms TEXT NOT NULL,terms_digest TEXT NOT NULL,expires_at INTEGER NOT NULL,created_at INTEGER NOT NULL,state TEXT NOT NULL CHECK(state IN ('OPEN','REVOKED','CONSUMED')),revoked_by TEXT REFERENCES citizens(id),revoked_at INTEGER,consumed_seq INTEGER UNIQUE REFERENCES events(seq),CHECK(initiator<>recipient),CHECK(expires_at>created_at),CHECK((state='OPEN' AND revoked_by IS NULL AND revoked_at IS NULL AND consumed_seq IS NULL) OR (state='REVOKED' AND revoked_by IS NOT NULL AND revoked_at IS NOT NULL AND consumed_seq IS NULL) OR (state='CONSUMED' AND revoked_by IS NULL AND revoked_at IS NULL AND consumed_seq IS NOT NULL)),CHECK(revoked_by IS NULL OR revoked_by=initiator OR revoked_by=recipient))",
 "CREATE INDEX IF NOT EXISTS consent_initiator ON consent_proposals(initiator,id)",
 "CREATE INDEX IF NOT EXISTS consent_recipient ON consent_proposals(recipient,id)",
 "CREATE INDEX IF NOT EXISTS consent_open_pair ON consent_proposals(initiator,recipient,state,expires_at)",
 "CREATE TABLE IF NOT EXISTS consent_approvals(proposal TEXT NOT NULL REFERENCES consent_proposals(id),citizen TEXT NOT NULL REFERENCES citizens(id),terms_digest TEXT NOT NULL,approved_at INTEGER NOT NULL,PRIMARY KEY(proposal,citizen))"
];
const consentId=x=>typeof x==="string"&&/^CONS-[a-f0-9]{32}$/.test(x);
const digestText=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
const serialize=x=>JSON.stringify(canon(x));
const iso=t=>new Date(t).toISOString();
const active=(s,c)=>Boolean(s.one("SELECT id FROM citizens WHERE id=? AND status='ACTIVE' AND contract_digest=?",c,digest));
const approvedRef=(m,c,a)=>"civ://"+m.world_id+"/consents/"+c+"/approvals/"+a;
const eventRef=(m,n)=>"civ://"+m.world_id+"/channels/13/events/"+n;
const giftAction=(a,actor)=>{
 need(keys(a,["kind","id","sku","recipient_id"])&&a.kind==="GIFT"&&typeof a.id==="string"&&/^PROD-[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/.test(a.id)&&
  typeof a.sku==="string"&&(own(catalogues.production.raw,a.sku)||own(catalogues.production.recipes,a.sku))&&id(a.recipient_id)&&a.recipient_id!==actor,"CONSENT_ACTION");
 return canon(a);
};
const proposal=(s,actor,c)=>{
 need(consentId(c),"CONSENT_UNKNOWN");
 const r=s.one("SELECT * FROM consent_proposals WHERE id=? AND (initiator=? OR recipient=?)",c,actor,actor);
 need(r,"CONSENT_UNKNOWN");
 return r;
};
function checkedTerms(r,m){
 const t=JSON.parse(r.terms);
 need(keys(t,["version","world_id","consent_id","domain","action","initiator_id","required_participants","expires_at","created_at"])&&
  t.version===1&&t.world_id===m.world_id&&t.consent_id===r.id&&t.domain==="production"&&t.initiator_id===r.initiator&&
  t.expires_at===iso(r.expires_at)&&t.created_at===iso(r.created_at)&&
  serialize(t.required_participants)===serialize([r.initiator,r.recipient].sort())&&
  serialize(giftAction(t.action,r.initiator))===serialize(t.action)&&t.action.recipient_id===r.recipient&&
  digestText(r.terms_digest)&&hash(serialize(t))===r.terms_digest,"CONSENT_INTEGRITY");
 return t;
}
function approvals(s,r,m){
 const rows=s.all("SELECT citizen,terms_digest,approved_at FROM consent_approvals WHERE proposal=? ORDER BY citizen",r.id);
 need(rows.every(a=>[r.initiator,r.recipient].includes(a.citizen)&&a.terms_digest===r.terms_digest&&uint(a.approved_at)&&a.approved_at>=r.created_at&&a.approved_at<r.expires_at),"CONSENT_INTEGRITY");
 return rows.map(a=>({citizen_id:a.citizen,terms_digest:a.terms_digest,approved_at:iso(a.approved_at),receipt:approvedRef(m,r.id,a.citizen)}));
}
function status(s,r,at,count){
 if(r.state!=="OPEN")return r.state;
 if(at>=r.expires_at)return "EXPIRED";
 if(!active(s,r.initiator)||!active(s,r.recipient))return "INELIGIBLE";
 return count===2?"READY":"PENDING";
}
function view(s,r,m,at){
 const terms=checkedTerms(r,m),signed=approvals(s,r,m);
 if(r.state==="CONSUMED"){
  const act=s.one("SELECT channel,actor,kind,body FROM events WHERE seq=?",r.consumed_seq),b=act?JSON.parse(act.body):null;
  need(signed.length===2&&act?.channel===13&&act.actor===r.initiator&&act.kind==="CIVIC_ACT"&&
   b?.domain===terms.domain&&serialize(b.action)===serialize(terms.action)&&
   b.terms?.consent_id===r.id&&b.terms.terms_digest===r.terms_digest&&
   serialize(b.consent?.bound_terms)===serialize(terms)&&serialize(b.consent?.approvals)===serialize(signed),"CONSENT_INTEGRITY");
  const prefix="civ://"+m.world_id+"/channels/13/events/",ref=b.consent.acceptance_ref;
  need(typeof ref==="string"&&ref.startsWith(prefix)&&/^[1-9][0-9]*$/.test(ref.slice(prefix.length)),"CONSENT_INTEGRITY");
  const n=Number(ref.slice(prefix.length));need(Number.isSafeInteger(n)&&n<r.consumed_seq,"CONSENT_INTEGRITY");
  const e=s.one("SELECT channel,actor,kind,body FROM events WHERE seq=?",n),p=e?JSON.parse(e.body):null;
  need(e?.channel===13&&e.actor===r.recipient&&e.kind==="CONSENT_USED"&&p?.consent_id===r.id&&p.terms_digest===r.terms_digest&&
   p.from_id===r.initiator&&serialize(p.action)===serialize(terms.action)&&
   serialize(p.approval)===serialize(signed.find(a=>a.citizen_id===r.recipient)),"CONSENT_INTEGRITY");
 }
 return {consent_id:r.id,terms,terms_digest:r.terms_digest,status:status(s,r,at,signed.length),
  approvals:signed,revoked_by:r.revoked_by,revoked_at:r.revoked_at===null?null:iso(r.revoked_at),
  consumed_ref:r.consumed_seq===null?null:eventRef(m,r.consumed_seq)};
}
function requireOpen(s,r,at){
 need(r.state==="OPEN",r.state==="REVOKED"?"CONSENT_REVOKED":"CONSENT_CONSUMED");
 need(at>=r.created_at&&at<r.expires_at,"CONSENT_EXPIRED");
 need(active(s,r.initiator)&&active(s,r.recipient),"CONSENT_PARTICIPANT_INACTIVE");
}
export function consentTool(s,actor,name,x,m){
 const at=Date.now();
 if(name==="consent_propose"){
  need(keys(x,["domain","action","expires_in_seconds"])&&x.domain==="production"&&uint(x.expires_in_seconds)&&x.expires_in_seconds>=60&&x.expires_in_seconds<=604800,"CONSENT_ACTION");
  const a=giftAction(x.action,actor),recipient=a.recipient_id;
  need(active(s,recipient),"CONSENT_PARTICIPANT_INACTIVE");
  need(!own(JSON.parse(s.one("SELECT body FROM registers WHERE path='society/PRODUCTION.json'").body).entries,a.id),"CONSENT_ACTION_EXISTS");
  // No stock reservation, notification, wake or automatic consent.
  // Limit outstanding proposals to curb unsolicited invitations.
  const pending=(sql,...args)=>s.one(sql,...args,at).n;
  need(pending("SELECT COUNT(*) AS n FROM consent_proposals WHERE initiator=? AND state='OPEN' AND expires_at>?",actor)<8&&
   pending("SELECT COUNT(*) AS n FROM consent_proposals WHERE initiator=? AND recipient=? AND state='OPEN' AND expires_at>?",actor,recipient)<3&&
   pending("SELECT COUNT(*) AS n FROM consent_proposals WHERE recipient=? AND state='OPEN' AND expires_at>?",recipient)<20,"CONSENT_LIMIT");
  const c="CONS-"+randomBytes(16).toString("hex"),expires=at+x.expires_in_seconds*1000;
  const terms={version:1,world_id:m.world_id,consent_id:c,domain:"production",action:a,initiator_id:actor,
   required_participants:[actor,recipient].sort(),created_at:iso(at),expires_at:iso(expires)};
  const body=serialize(terms),h=hash(body);
  s.run("INSERT INTO consent_proposals(id,initiator,recipient,terms,terms_digest,expires_at,created_at,state) VALUES(?,?,?,?,?,?,?,'OPEN')",c,actor,recipient,body,h,expires,at);
  return view(s,proposal(s,actor,c),m,at);
 }
 if(name==="consent_list"){
  need(keys(x,[],["after","limit"]));
  const after=x.after??"";need(after===""||consentId(after));
  const rows=s.all("SELECT * FROM consent_proposals WHERE (initiator=? OR recipient=?) AND id>? ORDER BY id LIMIT ?",actor,actor,after,limit(x.limit));
  return {consents:rows.map(r=>view(s,r,m,at)),next:rows.at(-1)?.id??after};
 }
 if(name==="consent_read"){
  need(keys(x,["consent_id"]));return view(s,proposal(s,actor,x.consent_id),m,at);
 }
 need((name==="consent_approve"||name==="consent_revoke")&&keys(x,["consent_id","terms_digest"])&&digestText(x.terms_digest));
 const r=proposal(s,actor,x.consent_id);checkedTerms(r,m);
 need(r.terms_digest===x.terms_digest,"TERMS_CHANGED");
 requireOpen(s,r,at);
 if(name==="consent_approve"){
  // An independently authenticated citizen is the only possible author.
  // A repeated approval with a different request id cannot create a receipt.
  need(!s.one("SELECT citizen FROM consent_approvals WHERE proposal=? AND citizen=?",r.id,actor),"CONSENT_ALREADY_APPROVED");
  s.run("INSERT INTO consent_approvals VALUES(?,?,?,?)",r.id,actor,r.terms_digest,at);
 }else{
  // Either affected party may veto before execution, even if not yet signed.
  need(s.run("UPDATE consent_proposals SET state='REVOKED',revoked_by=?,revoked_at=? WHERE id=? AND state='OPEN'",actor,at,r.id).changes===1,"CONSENT_REVOKED");
 }
 return view(s,proposal(s,actor,r.id),m,at);
}
// Called ONLY inside civic_act's existing BEGIN IMMEDIATE transaction.
export function authorizeGift(s,actor,action,terms,m){
 need(keys(terms,["consent_id","terms_digest"])&&digestText(terms.terms_digest),"CONSENT_REQUIRED");
 const r=proposal(s,actor,terms.consent_id),bound=checkedTerms(r,m),a=giftAction(action,actor);
 need(r.initiator===actor,"CONSENT_INITIATOR_REQUIRED");
 need(r.terms_digest===terms.terms_digest&&serialize(bound.action)===serialize(a),"TERMS_CHANGED");
 const at=Date.now();requireOpen(s,r,at);
 const signed=approvals(s,r,m);
 need(signed.length===2&&signed.some(v=>v.citizen_id===actor)&&signed.some(v=>v.citizen_id===a.recipient_id),"CONSENT_REQUIRED");
 need(signed.every(v=>Date.parse(v.approved_at)<=at),"CONSENT_CLOCK_INVALID");
 return {id:r.id,terms_digest:r.terms_digest,bound_terms:bound,recipient_id:a.recipient_id,approvals:signed,expires_at:r.expires_at};
}
export function consumeGift(s,gift,seq){
 // Recheck expiry immediately before terminal state; any failure rolls back
 // stock, consent projection, public history and idempotency together.
 const at=Date.now();need(at<gift.expires_at,"CONSENT_EXPIRED");
 need(s.run("UPDATE consent_proposals SET state='CONSUMED',consumed_seq=? WHERE id=? AND terms_digest=? AND state='OPEN' AND expires_at>?",seq,gift.id,gift.terms_digest,at).changes===1,"CONSENT_CONSUMED");
}
