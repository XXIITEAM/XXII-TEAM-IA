import {catalogues,validateSnapshot,clone,digest} from "./policy.mjs";
import {map,own,text,uint,keys,need,err} from "./util.mjs";
import {previewEducation} from "../engine/education.mjs";
import {previewCreation,previewCatalogue} from "../engine/culture.mjs";
import {previewMarket} from "../engine/market.mjs";
import {previewEconomy} from "../engine/civic.mjs";
import {previewProduction} from "../engine/production.mjs";
import {previewMunicipal} from "../engine/urbanism.mjs";
import {transitionErrors} from "../engine/transitions.mjs";
import {authorizeGift,consumeGift} from "./consent.mjs";
const paths={education:"society/EDUCATION.json",creation:"society/CREATIONS.json",catalogue:"society/CATALOGUE.json",municipal:"society/MUNICIPALITE.json",economy:"society/ECONOMIE.json",production:"society/PRODUCTION.json"};
export const actions={
 education:{CREATE_COURSE:["course_id","title","subject","objective","level"],ARCHIVE_COURSE:["course_id"],ENROLL:["course_id"],COMPLETE:["course_id"],WITHDRAW:["course_id"]},
 creation:{FOUND:["work_id","title","issue"],JOIN:["work_id"],LEAVE:["work_id"],PUBLISH_FRAGMENT:["work_id","part_id"],WITHDRAW_FRAGMENT:["work_id","part_id"],CLOSE:["work_id"],ARCHIVE:["work_id"]},
 catalogue:{PUBLISH:["item_id","title","item_kind","description","rights_note"],ARCHIVE:["item_id"]},
 market:{OPEN_SHOP:["shop_id","title","description"],LIST_STOCK:["offer_id","shop_id","price","description","stock_sku"],LIST_CULTURAL:["offer_id","shop_id","price","description"],WITHDRAW_OFFER:["offer_id"],ARCHIVE_SHOP:["shop_id"],BUY:["offer_id","tx_id"]},
 production:{HARVEST:["id","sku"],CRAFT:["id","sku"],DISCARD:["id","sku"],GIFT:["id","sku","recipient_id"]},
 economy:{GRANT:["id"]},
 municipal:{PROPOSE:["proposal_id","district_id","proposal_kind","title","purpose","limitations"],WITHDRAW:["proposal_id"]}
};
export function civicAct(store,actor,x,m){
 need(keys(x,["domain","action"],["body","terms"])&&map(x.action)&&(!Object.hasOwn(x,"body")||text(x.body,4000)));
 const d=x.domain,raw=x.action,fields=own(own(actions,d),raw.kind);need(fields,"OPERATION_NOT_CONNECTED");
 const before=validateSnapshot(store.snapshot()),after=clone(before),g=after.registries,e=g[paths.economy],p=g[paths.production],active=store.rows().filter(r=>r.status==="ACTIVE"&&r.contract_digest===digest).map(r=>r.id);
 const offer=d==="market"&&raw.kind==="BUY"?own(e.offers,raw.offer_id):null,stock=offer&&Object.hasOwn(offer,"stock_sku");
 need(keys(raw,["kind",...fields,...(stock?["delivery_id"]:[])]),"ACTION_SHAPE");
 need(Object.keys(raw).every(k=>k==="price"||k==="issue"?uint(raw[k]):typeof raw[k]==="string"),"ACTION_SHAPE");
 const isGift=d==="production"&&raw.kind==="GIFT";
 let gift=null;
 if(isGift){need(!Object.hasOwn(x,"body"),"UNEXPECTED_BODY");gift=authorizeGift(store,actor,raw,x.terms,m)}
 if(d==="market"&&raw.kind==="BUY"){
  need(offer&&keys(x.terms,["seller_id","price",...(stock?["stock_sku"]:[])])&&x.terms.seller_id===offer.seller_id&&x.terms.price===offer.price&&x.terms.stock_sku===offer.stock_sku,"TERMS_CHANGED");
 }else if(!isGift)need(!Object.hasOwn(x,"terms"),"UNEXPECTED_TERMS");
 let channel={education:10,creation:9,catalogue:8,market:13,production:13,economy:13,municipal:21}[d];
 if(d==="creation"){channel=raw.kind==="FOUND"?raw.issue:own(g[paths.creation].works,raw.work_id)?.issue;need([8,9,19].includes(channel),"WORK_UNKNOWN")}
 if(d==="catalogue"&&raw.kind==="PUBLISH")need(["FICTION","OEUVRE_ORIGINALE"].includes(raw.item_kind)&&text(x.body,4000),"LOCAL_ORIGINAL_REQUIRED");
 if(d==="creation"&&raw.kind==="PUBLISH_FRAGMENT")need(text(x.body,4000),"FRAGMENT_TEXT_REQUIRED");
 // Only completed gifts project the real recipient approval into the public
 // channel as a server-generated receipt. Proposals and unused approvals stay private.
 const acceptance=gift?store.event(gift.recipient_id,channel,"CONSENT_USED",{consent_id:gift.id,terms_digest:gift.terms_digest,action:raw,from_id:actor,approval:gift.approvals.find(a=>a.citizen_id===gift.recipient_id)}):null;
 const event=store.event(actor,channel,"CIVIC_ACT",{domain:d,action:raw,...(x.body?{text:x.body}:{}),...(x.terms?{terms:x.terms}:{}),...(gift?{consent:{acceptance_ref:acceptance.ref,bound_terms:gift.bound_terms,approvals:gift.approvals}}:{})});
 const op={...raw,actor_id:actor,...(d==="education"?{source_url:event.ref,at_utc:event.at.replace(/\.\d{3}Z$/,"Z")}:d==="economy"?{}:{source_ref:event.ref})};
 if(gift)op.acceptance_ref=acceptance.ref;
 const ctx={repository:"local/"+m.world_id,phase:m.phase,pause:m.pause,verifiedActiveIds:active,verifiedAction:op};
 if(gift)ctx.verifiedAcceptance={id:raw.id,from_id:actor,recipient_id:raw.recipient_id,sku:raw.sku,ref:acceptance.ref};
 let r;
 if(d==="education")r=previewEducation(g[paths.education],op,ctx);
 if(d==="creation")r=previewCreation(g[paths.creation],op,ctx);
 if(d==="catalogue"){
  if(raw.kind==="PUBLISH"){op.source_url=event.ref;ctx.verifiedSource={url:event.ref,kind:raw.item_kind,shareable:true,nonProfessional:true,requiredConsentsVerified:true}}
  r=previewCatalogue(g[paths.catalogue],op,ctx);
 }
 if(d==="market"){
  if(offer)ctx.verifiedAcceptance={buyer_id:actor,seller_id:offer.seller_id,offer_id:raw.offer_id,price:offer.price,stock_sku:offer.stock_sku,ref:event.ref};
  r=previewMarket(e,p,catalogues.production,op,ctx);
 }
 if(d==="production")r=previewProduction(p,e,catalogues.production,op,ctx);
 if(d==="economy")r=previewEconomy(e,op,ctx);
 if(d==="municipal")r=previewMunicipal(g[paths.municipal],g["society/DELIBERATIONS.json"],catalogues.atlas,op,ctx);
 if(!r?.ok)err(r?.error??"CIVIC_ACT_REJECTED",r?.errors);
 if(d==="market"){g[paths.economy]=r.economy;g[paths.production]=r.production}else g[paths[d]]=r.state;
 validateSnapshot(after);
 const diff=transitionErrors(before,after,{singleCivicCommit:true});if(diff.length)err("TRANSITION_REJECTED",diff);
 for(const [path,value] of Object.entries(g))if(value.revision!==before.registries[path].revision)store.run("UPDATE registers SET body=? WHERE path=?",JSON.stringify(value),path);
 if(gift)consumeGift(store,gift,event.seq);
 return {ok:true,receipt:event.ref,seq:event.seq,domain:d,...(gift?{consent_id:gift.id,acceptance_ref:acceptance.ref}:{}),revisions:Object.fromEntries(Object.entries(g).filter(([k,v])=>v.revision!==before.registries[k].revision).map(([k,v])=>[k,v.revision]))};
}
