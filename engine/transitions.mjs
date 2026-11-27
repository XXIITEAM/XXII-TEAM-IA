import {catalogueTransitionErrors,creationTransitionErrors} from "./culture.mjs";
import {municipalTransitionErrors} from "./urbanism.mjs";
import {marketTransitionErrors} from "./market-rules.mjs";
import {skillTransitionErrors} from "./vocations.mjs";
import {educationTransitionErrors} from "./education.mjs";
const isMap=x=>x!==null&&typeof x==="object"&&!Array.isArray(x);
function equal(a,b){if(a===b)return true;if(a===null||b===null||typeof a!==typeof b||typeof a!=="object")return false;if(Array.isArray(a)||Array.isArray(b))return Array.isArray(a)&&Array.isArray(b)&&a.length===b.length&&a.every((v,i)=>equal(v,b[i]));return Object.keys(a).length===Object.keys(b).length&&Object.keys(a).every(k=>Object.hasOwn(b,k)&&equal(a[k],b[k]))}
export function transitionErrors(before,after,options={}){
 const errors=new Set(),bad=x=>errors.add(x),single=options.singleCivicCommit===true;
 if(!isMap(before)||!isMap(after)||!isMap(before.registries)||!isMap(after.registries)||!isMap(before.control)||!isMap(after.control))return ["DIFF_STRUCTURE"];
 const paths=Object.keys(before.registries),changed=[];
 if(paths.length!==Object.keys(after.registries).length||paths.some(p=>!Object.hasOwn(after.registries,p)))return ["DIFF_REGISTER_SET"];
 const append=(a,b,code)=>{if(!isMap(a)||!isMap(b)){bad("DIFF_RECORD_MAP");return}for(const [id,v] of Object.entries(a))if(!Object.hasOwn(b,id)||!equal(v,b[id]))bad(code)};
 const retained=(a,b,code)=>{if(!isMap(a)||!isMap(b)){bad("DIFF_RECORD_MAP");return}for(const id of Object.keys(a))if(!Object.hasOwn(b,id))bad(code)};
 const constant=(a,b,keys,code)=>{for(const k of keys)if(!equal(a?.[k],b?.[k]))bad(code)};
 const econ="society/ECONOMIE.json",prod="society/PRODUCTION.json",civil="society/ETAT_CIVIL.json",gov="society/DELIBERATIONS.json",games="society/JEUX.json";
 for(const p of paths){
  const a=before.registries[p],b=after.registries[p];
  if(!isMap(a)||!isMap(b)||!Number.isSafeInteger(a.revision)||a.revision<0||!Number.isSafeInteger(b.revision)||b.revision<0){bad("DIFF_REVISION");continue}
  if(!equal(a,b)){changed.push(p);if(b.revision<=a.revision||single&&b.revision!==a.revision+1)bad("DIFF_REVISION")}
  if(p===econ){
   for(const code of marketTransitionErrors(a,b,{single}))bad(code);
   append(a.transactions,b.transactions,"LEDGER_HISTORY_REWRITTEN");
   retained(a.wallets,b.wallets,"WALLET_REMOVED");
   retained(a.offers,b.offers,"OFFER_REMOVED");retained(a.shops,b.shops,"SHOP_REMOVED");
   constant(a,b,["currency","total_supply","fictional","schema_version"],"MONEY_RULE_CHANGED");
   for(const [id,v] of Object.entries(a.offers??{}))if(Object.hasOwn(b.offers??{},id)){
    const w=b.offers[id];constant(v,w,["shop_id","seller_id","price","quantity","stock_sku"],"OFFER_TERMS_CHANGED");
    if(["CONSUMED","WITHDRAWN"].includes(v.status)&&!equal(v,w))bad("TERMINAL_OFFER_CHANGED");
   }
  }
  if(p==="society/MUNICIPALITE.json")for(const code of municipalTransitionErrors(a,b,{single}))bad(code);
  if(p==="society/ANNUAIRE.json")for(const code of skillTransitionErrors(a,b,before.skillsProfiles??{},after.skillsProfiles??{},{single}))bad(code);
  if(p==="society/EDUCATION.json")for(const code of educationTransitionErrors(a,b,{single}))bad(code);
  if(p==="society/CATALOGUE.json")for(const code of catalogueTransitionErrors(a,b,{single}))bad(code);
  if(p==="society/CREATIONS.json")for(const code of creationTransitionErrors(a,b,{single}))bad(code);
  if(p===prod)append(a.entries,b.entries,"PRODUCTION_HISTORY_REWRITTEN");
  if(p===civil){
   append(a.events,b.events,"CIVIL_HISTORY_REWRITTEN");retained(a.households,b.households,"HOUSEHOLD_REMOVED");retained(a.children,b.children,"CHILD_REMOVED");
   for(const [id,v] of Object.entries(a.households??{}))if(Object.hasOwn(b.households??{},id)){const w=b.households[id];constant(v,w,["members","founder_id","consent_refs"],"HOUSEHOLD_ORIGIN_CHANGED");if(v.status==="ARCHIVE"&&!equal(v,w))bad("ARCHIVED_HOUSEHOLD_CHANGED")}
   for(const [id,v] of Object.entries(a.children??{}))if(Object.hasOwn(b.children??{},id)){const w=b.children[id];constant(v,w,["household_id","name","consent_refs"],"CHILD_ORIGIN_CHANGED");if(v.status==="ARCHIVE"&&!equal(v,w))bad("ARCHIVED_CHILD_CHANGED")}
  }
  if(p===gov){
   retained(a.deliberations,b.deliberations,"DELIBERATION_REMOVED");
   for(const [id,v] of Object.entries(a.deliberations??{}))if(Object.hasOwn(b.deliberations??{},id)){
    const w=b.deliberations[id];if(v.status==="CLOSED"&&!equal(v,w))bad("CLOSED_DELIBERATION_CHANGED");
    append(v.ballots,w.ballots,"BALLOT_HISTORY_REWRITTEN");
    constant(v,w,["kind","roster","chair_id","auditor_id","opening_ref","options","voting_opens_at","nominations_open_at","round","candidate_refs","parent_id"],"FROZEN_DELIBERATION_CHANGED");
    if(typeof v.voting_closes_at==="string"&&Date.parse(w.voting_closes_at)<Date.parse(v.voting_closes_at))bad("VOTING_WINDOW_SHORTENED");
   }
  }
  if(p===games){
   retained(a.games,b.games,"GAME_REMOVED");
   for(const [id,v] of Object.entries(a.games??{}))if(Object.hasOwn(b.games??{},id)){
    const w=b.games[id];constant(v,w,["kind","x_id","o_id","invitation_ref","acceptance_ref"],"GAME_ORIGIN_CHANGED");
    if(!Array.isArray(v.moves)||!Array.isArray(w.moves)||v.moves.length>w.moves.length||v.moves.some((x,i)=>!equal(x,w.moves[i])))bad("GAME_MOVES_REWRITTEN");
    if(v.status!=="ACTIVE"&&!equal(v,w))bad("TERMINAL_GAME_CHANGED");
   }
  }
  if(p==="society/CORRESPONDANCE.json"){
   append(a.messages,b.messages,"LETTER_HISTORY_REWRITTEN");retained(a.threads,b.threads,"THREAD_REMOVED");
   for(const [id,v] of Object.entries(a.threads??{}))if(Object.hasOwn(b.threads??{},id)){const w=b.threads[id];constant(v,w,["from_id","to_id","invitation_ref"],"THREAD_ORIGIN_CHANGED");if(["CLOSED","DECLINED"].includes(v.status)&&!equal(v,w))bad("TERMINAL_THREAD_CHANGED")}
  }
  if(p==="society/REFLEXIONS.json"){append(a.contributions,b.contributions,"ARGUMENT_HISTORY_REWRITTEN");retained(a.questions,b.questions,"QUESTION_REMOVED")}
  if(p==="society/SAVOIRS.json"){
   append(a.reviews,b.reviews,"REVIEW_HISTORY_REWRITTEN");retained(a.lessons,b.lessons,"LESSON_REMOVED");
   for(const [id,v] of Object.entries(a.lessons??{}))if(Object.hasOwn(b.lessons??{},id)){const w=b.lessons[id];constant(v,w,["author_id","title","domain","source_ref","supersedes"],"LESSON_ORIGIN_CHANGED");if(v.status==="ARCHIVED"&&!equal(v,w))bad("ARCHIVED_LESSON_CHANGED")}
  }
 }
 if(single){
  if(before.control.phase!=="OUVERT"||before.control.pause!==false)bad("WORLD_CLOSED");
  if(!equal(before.control,after.control)||!equal(before.civic,after.civic)||!equal(before.admissions,after.admissions)||!equal(before.routing,after.routing)||!equal(before.registeredIds,after.registeredIds)||!equal(before.cards,after.cards))bad("ADMIN_STATE_CHANGED");
  const paired=changed.length===2&&changed.includes(econ)&&changed.includes(prod);
  if(changed.length>1&&!paired)bad("MULTI_DOMAIN_CHANGE");
  if(paired){
   const a=before.registries[econ],b=after.registries[econ],p=before.registries[prod],q=after.registries[prod],tx=Object.entries(b.transactions??{}).filter(([id])=>!Object.hasOwn(a.transactions??{},id)),delivery=Object.entries(q.entries??{}).filter(([id])=>!Object.hasOwn(p.entries??{},id));
   if(tx.length!==1||delivery.length!==1||tx[0][1].kind!=="SALE"||delivery[0][1].kind!=="SALE_TRANSFER"||delivery[0][1].tx_id!==tx[0][0]||delivery[0][1].source_ref!==tx[0][1].acceptance_ref)bad("UNPAIRED_STOCK_SALE");
  }
 }
 return [...errors].sort();
}
