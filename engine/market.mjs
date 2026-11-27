import {economyErrors,previewEconomy} from "./civic.mjs";
import {catalogueErrors,replayProduction} from "./production.mjs";
import {marketRecordsErrors,marketId} from "./market-rules.mjs";
import {civicRef} from "./life.mjs";

const map=x=>x!==null&&typeof x==="object"&&!Array.isArray(x);
const cit=x=>typeof x==="string"&&/^CIT-\d{4,12}$/.test(x);
const exact=(x,keys)=>map(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const clone=x=>JSON.parse(JSON.stringify(x));
const own=(o,k)=>Object.hasOwn(o,k)?o[k]:null;
const fields={
 OPEN_SHOP:["shop_id","title","description"],LIST_STOCK:["offer_id","shop_id","price","description","stock_sku"],
 LIST_CULTURAL:["offer_id","shop_id","price","description"],WITHDRAW_OFFER:["offer_id"],ARCHIVE_SHOP:["shop_id"],
 BUY:["offer_id","tx_id"]
};
function checkState(e,p,c,repo){
 const money=economyErrors(e,repo),stock=replayProduction(p,e,c,repo),market=marketRecordsErrors(e,p,repo);
 return {errors:[...new Set([...money,...stock.errors,...market])],stock};
}

// The caller must independently verify the actor, source, terms, and both parties.
// Preview returns a pair of proposed snapshots; never writes, assigns or executes.
export function previewMarket(e,p,c,op,ctx){
 const fail=error=>({ok:false,error});
 if(ctx?.phase!=="OUVERT"||ctx.pause!==false)return fail("WORLD_CLOSED");
 if(!map(op)||!cit(op.actor_id)||!Array.isArray(ctx.verifiedActiveIds)||!ctx.verifiedActiveIds.includes(op.actor_id))return fail("ACTOR_UNKNOWN");
 const base=checkState(e,p,c,ctx.repository);
 if(base.errors.length)return {ok:false,error:"INVALID_BASE",errors:base.errors};
 const specific=typeof op.kind==="string"?own(fields,op.kind):null;
 if(!specific)return fail("UNKNOWN_OPERATION");
 const buy=op.kind==="BUY",offer=typeof op.offer_id==="string"?own(e.offers,op.offer_id):null;
 const stockSale=buy&&offer&&Object.hasOwn(offer,"stock_sku");
 const keys=["kind","actor_id","source_ref",...specific,...(stockSale?["delivery_id"]:[])];
 if(!exact(op,keys)||!exact(ctx.verifiedAction,keys)||!keys.every(k=>op[k]===ctx.verifiedAction[k])||!civicRef(op.source_ref,ctx.repository,13))return fail("ACTION_RECEIPT");
 if(("shop_id" in op&&!marketId(op.shop_id,"SHOP"))||("offer_id" in op&&!marketId(op.offer_id,"OFF")))return fail("INPUT_ID");
 const actor=op.actor_id,n=clone(e),q=clone(p);
 let proposed=n;
 if(op.kind==="OPEN_SHOP"){
  if(own(n.shops,op.shop_id)||Object.values(n.shops).some(s=>s.owner_id===actor&&s.status==="ACTIVE"))return fail("SHOP_UNAVAILABLE");
  n.shops[op.shop_id]={owner_id:actor,title:op.title,description:op.description,source_ref:op.source_ref,status:"ACTIVE"};
 }else if(op.kind==="LIST_STOCK"||op.kind==="LIST_CULTURAL"){
  const shop=own(n.shops,op.shop_id);
  if(!shop||shop.owner_id!==actor||shop.status!=="ACTIVE"||own(n.offers,op.offer_id))return fail("SHOP_OR_OFFER");
  n.offers[op.offer_id]={shop_id:op.shop_id,seller_id:actor,price:op.price,quantity:1,description:op.description,source_ref:op.source_ref,status:"ACTIVE"};
  if(op.kind==="LIST_STOCK")n.offers[op.offer_id].stock_sku=op.stock_sku;
 }else if(op.kind==="WITHDRAW_OFFER"){
  const o=own(n.offers,op.offer_id);
  if(!o||o.seller_id!==actor||o.status!=="ACTIVE")return fail("OFFER_OWNER_OR_STATE");
  o.status="WITHDRAWN";o.closure_ref=op.source_ref;
 }else if(op.kind==="ARCHIVE_SHOP"){
  const shop=own(n.shops,op.shop_id);
  if(!shop||shop.owner_id!==actor||shop.status!=="ACTIVE"||Object.values(n.offers).some(o=>o.shop_id===op.shop_id&&o.status==="ACTIVE"))return fail("SHOP_HAS_ACTIVE_OFFERS_OR_WRONG_OWNER");
  shop.status="ARCHIVED";shop.closure_ref=op.source_ref;
 }else if(buy){
  if(!offer||!marketId(op.tx_id,"TX"))return fail("OFFER_OR_TX");
  const a=ctx.verifiedAcceptance;
  if(!a||a.buyer_id!==actor||a.seller_id!==offer.seller_id||a.offer_id!==op.offer_id||a.price!==offer.price||a.ref!==op.source_ref||a.stock_sku!==offer.stock_sku)return fail("ACCEPTANCE_TERMS");
  const z=previewEconomy(e,{kind:"SALE",id:op.tx_id,actor_id:actor,offer_id:op.offer_id,acceptance_ref:op.source_ref},ctx);
  if(!z.ok)return {ok:false,error:"ECONOMY_REJECTED",errors:z.errors};
  proposed=z.state;
  if(stockSale){
   if(!marketId(op.delivery_id,"PROD")||Object.hasOwn(q.entries,op.delivery_id))return fail("DELIVERY_ID");
   q.entries[op.delivery_id]={kind:"SALE_TRANSFER",actor_id:offer.seller_id,recipient_id:actor,sku:offer.stock_sku,tx_id:op.tx_id,source_ref:op.source_ref,sequence:Object.keys(q.entries).length+1};
   q.revision++;
  }
 }
 if(!buy)proposed.revision++;
 const after=checkState(proposed,q,c,ctx.repository);
 return after.errors.length?{ok:false,error:"INVALID_RESULT",errors:after.errors}:{ok:true,previewOnly:true,authorization:false,economy:proposed,production:q,stocks:after.stock.stocks,atomicPairRequired:Boolean(stockSale)};
}

// Show only the requested recipe, current free stock and material needs.
// No purchase, harvest, craft, scheduling, or use of essential services.
export function craftingView(p,e,c,actor,sku,repo){
 if(!cit(actor)||catalogueErrors(c).length||!Object.hasOwn(c.recipes,sku))return null;
 const base=replayProduction(p,e,c,repo);if(!base.ok)return null;
 const stock=base.stocks[actor]??{},reserved={};
 for(const o of Object.values(e.offers))if(o?.status==="ACTIVE"&&o.seller_id===actor&&typeof o.stock_sku==="string")reserved[o.stock_sku]=(reserved[o.stock_sku]??0)+1;
 const recipe=c.recipes[sku],inputs=Object.entries(recipe.inputs).map(([key,required])=>{
  const owned=stock[key]??0,held=reserved[key]??0,free=owned-held;
  return {sku:key,required,owned,reserved:held,free,missing:Math.max(0,required-free)};
 });
 const capacity=Math.max(0,c.stock_limit_per_sku-(stock[sku]??0));
 return {sku,inputs,output:recipe.output,canCraft:capacity>=recipe.output&&inputs.every(i=>i.missing===0),maxCraftable:Math.min(Math.floor(capacity/recipe.output),...inputs.map(i=>Math.floor(i.free/i.required))),previewOnly:true,authorization:false};
}
