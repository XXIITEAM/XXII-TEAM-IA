import {civicRef} from "./life.mjs";
const isMap=x=>x!==null&&typeof x==="object"&&!Array.isArray(x);
const cit=x=>typeof x==="string"&&/^CIT-\d{4,12}$/.test(x);
const uint=x=>Number.isSafeInteger(x)&&x>=0;
const clone=x=>JSON.parse(JSON.stringify(x));

export function catalogueErrors(c){
 if(!isMap(c)||c.fictional!==true||c.schema_version!==1||c.stock_limit_per_sku!==20||!isMap(c.raw)||!isMap(c.recipes))return ["CATALOGUE_HEADER"];
 const errors=[],raw=Object.keys(c.raw),recipes=Object.keys(c.recipes),keys=new Set([...raw,...recipes]);
 if(keys.size!==raw.length+recipes.length||[...keys].some(x=>!/^[A-Z][A-Z0-9_]{0,30}$/.test(x)))errors.push("SKU_INVALID");
 for(const v of Object.values(c.raw))if(!isMap(v)||v.yield!==2||typeof v.title!=="string"||!v.title.trim())errors.push("RAW_INVALID");
 for(const [id,v] of Object.entries(c.recipes))if(!isMap(v)||v.output!==1||typeof v.title!=="string"||!v.title.trim()||!isMap(v.inputs)||!Object.keys(v.inputs).length||Object.entries(v.inputs).some(([k,n])=>k===id||!keys.has(k)||!uint(n)||n<1||n>20))errors.push("RECIPE_INVALID");
 const done=new Set(),visiting=new Set();
 function visit(k){if(visiting.has(k)){errors.push("RECIPE_CYCLE");return}if(done.has(k)||!Object.hasOwn(c.recipes,k))return;visiting.add(k);for(const n of Object.keys(c.recipes[k]?.inputs??{}))visit(n);visiting.delete(k);done.add(k)}
 for(const k of recipes)visit(k);return [...new Set(errors)];
}

export function replayProduction(p,e,c,repo){
 const fail=[],cat=catalogueErrors(c);if(cat.length)return {ok:false,errors:cat};
 if(!isMap(p)||p.schema_version!==1||p.fictional!==true||!uint(p.revision)||!isMap(p.entries)||!isMap(e?.transactions)||!isMap(e?.offers))return {ok:false,errors:["PRODUCTION_HEADER"]};
 const stocks={},seen=new Set(),delivered=new Set(),keys=new Set([...Object.keys(c.raw),...Object.keys(c.recipes)]),seq=Object.entries(p.entries);
 if(seq.some(([id,v])=>!/^PROD-[A-Za-z0-9._-]+$/.test(id)||!isMap(v)||!uint(v.sequence)||v.sequence===0))return {ok:false,errors:["PRODUCTION_SEQUENCE"]};
 seq.sort((a,b)=>a[1].sequence-b[1].sequence);
 const qty=(id,k)=>stocks[id]?.[k]??0;
 const add=(id,k,n)=>{if(!stocks[id])stocks[id]={};stocks[id][k]=qty(id,k)+n;if(stocks[id][k]===0)delete stocks[id][k]};
 const receipt=v=>{if(!civicRef(v,repo,13)||seen.has(v))return false;seen.add(v);return true};
 for(const [i,[id,v]] of seq.entries()){
  if(v.sequence!==i+1||!cit(v.actor_id)||!keys.has(v.sku)||!receipt(v.source_ref)){fail.push("PRODUCTION_EVENT");continue}
  const actor=v.actor_id,k=v.sku;
  if(v.kind==="HARVEST"){const raw=c.raw[k];if(!Object.hasOwn(c.raw,k)||qty(actor,k)+raw.yield>c.stock_limit_per_sku){fail.push("HARVEST_INVALID");continue}add(actor,k,raw.yield)}
  else if(v.kind==="CRAFT"){const r=Object.hasOwn(c.recipes,k)?c.recipes[k]:null;if(!r||qty(actor,k)+r.output>c.stock_limit_per_sku||Object.entries(r.inputs).some(([s,n])=>qty(actor,s)<n)){fail.push("CRAFT_INVALID");continue}for(const [s,n] of Object.entries(r.inputs))add(actor,s,-n);add(actor,k,r.output)}
  else if(v.kind==="DISCARD"){if(qty(actor,k)<1){fail.push("STOCK_UNDERFLOW");continue}add(actor,k,-1)}
  else if(v.kind==="GIFT"){
   if(!cit(v.recipient_id)||actor===v.recipient_id||qty(actor,k)<1||qty(v.recipient_id,k)>=c.stock_limit_per_sku||!receipt(v.acceptance_ref)){fail.push("GIFT_INVALID");continue}
   add(actor,k,-1);add(v.recipient_id,k,1)
  }else if(v.kind==="SALE_TRANSFER"){
   const tx=Object.hasOwn(e.transactions,v.tx_id)?e.transactions[v.tx_id]:null,off=tx&&Object.hasOwn(e.offers,tx.offer_id)?e.offers[tx.offer_id]:null;
   if(tx?.kind!=="SALE"||off?.status!=="CONSUMED"||off.stock_sku!==k||tx.seller_id!==actor||tx.buyer_id!==v.recipient_id||!cit(v.recipient_id)||v.recipient_id===actor||tx.acceptance_ref!==v.source_ref||delivered.has(v.tx_id)||qty(actor,k)<1||qty(v.recipient_id,k)>=c.stock_limit_per_sku){fail.push("DELIVERY_INVALID");continue}
   delivered.add(v.tx_id);add(actor,k,-1);add(v.recipient_id,k,1);
  }else fail.push("PRODUCTION_KIND");
 }
 for(const [id,tx] of Object.entries(e.transactions)){const off=e.offers[tx?.offer_id];if(tx?.kind==="SALE"&&off?.stock_sku!==undefined&&!delivered.has(id))fail.push("MISSING_DELIVERY")}
 const reservations=new Map();
 for(const v of Object.values(e.offers)){
  if(v?.stock_sku===undefined)continue;
  if(!keys.has(v.stock_sku)||!cit(v.seller_id)){fail.push("STOCK_OFFER_INVALID");continue}
  if(v.status==="ACTIVE"){const key=v.seller_id+"|"+v.stock_sku,n=(reservations.get(key)??0)+1;reservations.set(key,n);if(n>qty(v.seller_id,v.stock_sku))fail.push("STOCK_OVERBOOKED")}
 }
 const compact=Object.fromEntries(Object.entries(stocks).filter(([id,v])=>Object.keys(v).length));
 return {ok:fail.length===0,errors:[...new Set(fail)],stocks:compact};
}

export function previewProduction(p,e,c,op,ctx){
 const reject=error=>({ok:false,error});
 if(!ctx||ctx.phase!=="OUVERT"||ctx.pause!==false||!Array.isArray(ctx.verifiedActiveIds)||!op||!ctx.verifiedActiveIds.includes(op.actor_id))return reject("WORLD_OR_ACTOR");
 const before=replayProduction(p,e,c,ctx.repository);if(!before.ok)return {ok:false,error:"INVALID_BASE",errors:before.errors};
 if(!/^PROD-[A-Za-z0-9._-]+$/.test(op.id)||Object.hasOwn(p.entries,op.id)||!["HARVEST","CRAFT","DISCARD","GIFT"].includes(op.kind))return reject("INPUT");
 const a=ctx.verifiedAction;
 if(!a||a.id!==op.id||a.actor_id!==op.actor_id||a.kind!==op.kind||a.sku!==op.sku||a.source_ref!==op.source_ref)return reject("ACTION_RECEIPT");
 const ev={kind:op.kind,actor_id:op.actor_id,sku:op.sku,sequence:Object.keys(p.entries).length+1,source_ref:op.source_ref};
 if(op.kind==="GIFT"){
  const g=ctx.verifiedAcceptance;
  if(!ctx.verifiedActiveIds.includes(op.recipient_id)||!g||g.id!==op.id||g.from_id!==op.actor_id||g.recipient_id!==op.recipient_id||g.sku!==op.sku||g.ref!==op.acceptance_ref)return reject("GIFT_CONSENT");
  ev.recipient_id=op.recipient_id;ev.acceptance_ref=op.acceptance_ref;
 }
 // Receipts already attached to a shop, offer or monetary sale cannot authorize
 // another act of production. The sale/delivery pairing is handled by market.mjs.
 const marketRefs=new Set([...Object.values(e.shops??{}),...Object.values(e.offers??{})].flatMap(v=>[v?.source_ref,v?.closure_ref]).filter(v=>typeof v==="string"));
 for(const tx of Object.values(e.transactions))if(tx?.kind==="SALE")marketRefs.add(tx.acceptance_ref);
 if(marketRefs.has(ev.source_ref)||ev.kind==="GIFT"&&marketRefs.has(ev.acceptance_ref))return reject("RECEIPT_REUSED");
 const n=clone(p);n.entries[op.id]=ev;n.revision++;const after=replayProduction(n,e,c,ctx.repository);
 return after.ok?{ok:true,previewOnly:true,state:n,stocks:after.stocks}:{ok:false,error:"INVALID_RESULT",errors:after.errors};
}
