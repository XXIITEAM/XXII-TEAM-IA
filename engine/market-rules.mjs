import {civicRef} from "./life.mjs";
const map=x=>x!==null&&typeof x==="object"&&!Array.isArray(x);
const cit=x=>typeof x==="string"&&/^CIT-\d{4,12}$/.test(x);
const str=(x,n)=>typeof x==="string"&&x.trim().length>0&&x.length<=n;
const id=(x,prefix)=>typeof x==="string"&&new RegExp("^"+prefix+"-[A-Za-z0-9][A-Za-z0-9._-]{0,79}$").test(x);
const exact=(x,keys)=>map(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const shopKeys=["owner_id","title","description","source_ref","status"];
const offerKeys=["shop_id","seller_id","price","quantity","description","source_ref","status"];
export const marketId=id;
export function marketRecordsErrors(e,p,repo){
 if(!map(e?.shops)||!map(e?.offers)||!map(e?.transactions)||!map(p?.entries))return ["MARKET_RECORD_MAPS"];
 const errors=new Set(),refs=new Set();
 function receipt(ref){if(!civicRef(ref,repo,13)){errors.add("MARKET_RECEIPT");return}if(refs.has(ref))errors.add("MARKET_RECEIPT_REUSED");refs.add(ref)}
 // The matching SALE_TRANSFER intentionally shares a SALE receipt.
 for(const t of Object.values(e.transactions))if(t?.kind==="SALE")receipt(t.acceptance_ref);
 for(const v of Object.values(p.entries)){
  if(v?.kind!=="SALE_TRANSFER")receipt(v?.source_ref);
  if(v?.kind==="GIFT")receipt(v.acceptance_ref);
 }
 for(const [k,s] of Object.entries(e.shops)){
  if(!id(k,"SHOP")||!map(s)||!["ACTIVE","ARCHIVED"].includes(s.status)||!exact(s,s.status==="ARCHIVED"?[...shopKeys,"closure_ref"]:shopKeys)||!cit(s.owner_id)||!str(s.title,100)||!str(s.description,400)){errors.add("MARKET_SHOP_SHAPE");continue}
  receipt(s.source_ref);if(s.status==="ARCHIVED")receipt(s.closure_ref);
 }
 for(const [k,o] of Object.entries(e.offers)){
  if(!id(k,"OFF")||!map(o)||!["ACTIVE","CONSUMED","WITHDRAWN"].includes(o.status)||!exact(o,[...offerKeys,...(Object.hasOwn(o,"stock_sku")?["stock_sku"]:[]),...(o.status==="WITHDRAWN"?["closure_ref"]:[])])||!id(o.shop_id,"SHOP")||!cit(o.seller_id)||!Number.isSafeInteger(o.price)||o.price<0||o.price>5||o.quantity!==1||!str(o.description,400)||("stock_sku" in o&&(typeof o.stock_sku!=="string"||!/^[A-Z][A-Z0-9_]{0,30}$/.test(o.stock_sku)))){errors.add("MARKET_OFFER_SHAPE");continue}
  receipt(o.source_ref);if(o.status==="WITHDRAWN")receipt(o.closure_ref);
 }
 return [...errors].sort();
}
const equalFields=(a,b,keys)=>keys.every(k=>a?.[k]===b?.[k]);
// Both endpoint states are checked independently by the snapshot auditor.
export function marketTransitionErrors(a,b,{single=false}={}){
 if(!map(a?.shops)||!map(b?.shops)||!map(a?.offers)||!map(b?.offers)||!map(a?.transactions)||!map(b?.transactions))return ["MARKET_DIFF_STRUCTURE"];
 const errors=new Set(),changes=[];
 for(const [field,keys] of [["shops",shopKeys],["offers",[...offerKeys,"stock_sku"]]]){
  for(const [id,x] of Object.entries(a[field])){
   if(!Object.hasOwn(b[field],id)){errors.add("MARKET_RECORD_REMOVED");continue}
   const y=b[field][id];
   if(!equalFields(x,y,keys.filter(k=>k!=="status")))errors.add("MARKET_ORIGIN_CHANGED");
   if(x?.status!=="ACTIVE"&&!equalFields(x,y,[...keys,"closure_ref"]))errors.add("MARKET_TERMINAL_CHANGED");
   if(!equalFields(x,y,[...keys,"closure_ref"]))changes.push({field,id,before:x?.status,after:y?.status});
  }
  for(const [id,y] of Object.entries(b[field]))if(!Object.hasOwn(a[field],id)){
   changes.push({field,id,before:null,after:y?.status});
   if(single&&y?.status!=="ACTIVE")errors.add("MARKET_INITIAL_STATE");
  }
 }
 if(single){
  if(changes.length>1)errors.add("MARKET_MULTIPLE_RECORDS");
  const tx=Object.values(Object.fromEntries(Object.entries(b.transactions).filter(([k])=>!Object.hasOwn(a.transactions,k))));
  if(changes.length&&tx.length){
   const c=changes[0];
   if(changes.length!==1||c.field!=="offers"||c.before!=="ACTIVE"||c.after!=="CONSUMED"||tx.length!==1||tx[0]?.kind!=="SALE"||tx[0].offer_id!==c.id)errors.add("MARKET_MULTIPLE_ACTS");
  }
 }
 return [...errors].sort();
}
