import {serviceDirectoryErrors} from "./services.mjs";
import {infrastructureErrors,municipalErrors} from "./urbanism.mjs";
import {marketRecordsErrors} from "./market-rules.mjs";
import {directoryErrors,vocationCatalogueErrors} from "./vocations.mjs";
import {educationErrors} from "./education.mjs";
import {admissionErrors} from "./admission.mjs";
import {integrityErrors} from "./integrity.mjs";
import {governanceErrors} from "./governance.mjs";
import {replayProduction} from "./production.mjs";
import {civicRef} from "./life.mjs";
import {familyErrors} from "./census.mjs";
import {socialErrors} from "./social.mjs";
import {worldErrors} from "./world.mjs";
import {lifeErrors} from "./life.mjs";

export function calendar(opening,today){
  function day(s){if(typeof s!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(s))throw Error("DATE_FORMAT");const d=new Date(s+"T00:00:00Z");if(!Number.isFinite(d.getTime())||d.toISOString().slice(0,10)!==s)throw Error("DATE_INVALID");return d.getTime()/86400000;}
  if(opening===null)return {phase:"PREPARATION",day:null,season:null};
  const n=day(today)-day(opening);if(n<0)throw Error("BEFORE_OPENING");
  const seasonIndex=Math.floor(n/30);return {phase:"CALENDAR_ONLY",day:n,year:Math.floor(seasonIndex/4)+1,season:["Printemps","Été","Automne","Hiver"][seasonIndex%4],dayInSeason:n%30+1};
}

export function economyErrors(e,repository){
  const errors=[];const obj=x=>x!==null&&typeof x==="object"&&!Array.isArray(x);const uint=x=>Number.isSafeInteger(x)&&x>=0;
  if(!obj(e)||e.currency!=="LUM"||e.fictional!==true||e.total_supply!==1000||!uint(e.treasury)||!uint(e.revision)){return ["ECONOMY_HEADER"]}
  if(!["wallets","shops","offers","transactions"].every(k=>obj(e[k])))return ["ECONOMY_MAPS"];
  let sum=e.treasury;
  for(const [id,w] of Object.entries(e.wallets)){if(!/^CIT-\d{4,12}$/.test(id)||!obj(w)||!uint(w.balance)||w.balance>1000){errors.push("WALLET_INVALID");continue}sum+=w.balance}
  if(sum!==e.total_supply)errors.push("LUM_NOT_CONSERVED");
  const activeShops=new Set();
  for(const [id,s] of Object.entries(e.shops)){if(!obj(s)||!/^SHOP-[A-Za-z0-9._-]+$/.test(id)||!/^CIT-\d{4,12}$/.test(s.owner_id)||!["ACTIVE","ARCHIVED"].includes(s.status)){errors.push("SHOP_INVALID");continue}if(s.status==="ACTIVE"){if(activeShops.has(s.owner_id))errors.push("DUPLICATE_SHOP");activeShops.add(s.owner_id)}}
  for(const [id,o] of Object.entries(e.offers)){if(!obj(o)||!/^OFF-[A-Za-z0-9._-]+$/.test(id)||!e.shops[o.shop_id]||e.shops[o.shop_id].owner_id!==o.seller_id||!uint(o.price)||o.price>5||!["ACTIVE","CONSUMED","WITHDRAWN"].includes(o.status)||o.quantity!==1){errors.push("OFFER_INVALID");continue}if(o.status==="ACTIVE"&&e.shops[o.shop_id].status!=="ACTIVE")errors.push("SHOP_CLOSED")}
  let replayTreasury=1000;const replay={},usedOffers=new Set(),usedAcceptances=new Set();
  const txs=Object.entries(e.transactions);
  if(txs.some(([id,t])=>!/^TX-[A-Za-z0-9._-]+$/.test(id)||!obj(t)||!uint(t.sequence)||t.sequence===0)){errors.push("TX_INVALID");return errors}
  txs.sort((a,b)=>a[1].sequence-b[1].sequence);
  for(let i=0;i<txs.length;i++){const [id,t]=txs[i];
    if(t.sequence!==i+1){errors.push("TX_SEQUENCE");continue}
    if(t.kind==="GRANT"){if(!/^CIT-\d{4,12}$/.test(t.citizen_id)||t.amount!==12||Object.hasOwn(replay,t.citizen_id)||replayTreasury<12){errors.push("GRANT_INVALID");continue}replay[t.citizen_id]=12;replayTreasury-=12}
    else if(t.kind==="SALE"){const o=e.offers[t.offer_id],p=t.price,tax=p>=3?1:0;if(!o||o.status!=="CONSUMED"||o.seller_id!==t.seller_id||o.price!==p||t.seller_id===t.buyer_id||!Object.hasOwn(replay,t.buyer_id)||!Object.hasOwn(replay,t.seller_id)||!uint(p)||p>5||t.tax!==tax||replay[t.buyer_id]<p||usedOffers.has(t.offer_id)||typeof t.acceptance_ref!=="string"||!(repository?civicRef(t.acceptance_ref,repository,13):/^https:\/\/github\.com\/[^/]+\/[^/]+\/issues\/13#issuecomment-\d+$/.test(t.acceptance_ref))||usedAcceptances.has(t.acceptance_ref)){errors.push("SALE_INVALID");continue}usedOffers.add(t.offer_id);usedAcceptances.add(t.acceptance_ref);replay[t.buyer_id]-=p;replay[t.seller_id]+=p-tax;replayTreasury+=tax}
    else errors.push("TX_KIND");
  }
  if(replayTreasury!==e.treasury||Object.keys(replay).length!==Object.keys(e.wallets).length||Object.entries(replay).some(([id,v])=>e.wallets[id]?.balance!==v))errors.push("LEDGER_MISMATCH");
  if(Object.entries(e.offers).some(([id,o])=>o?.status==="CONSUMED"&&!usedOffers.has(id)))errors.push("CONSUMED_WITHOUT_SALE");
  return [...new Set(errors)];
}

export function previewEconomy(e,op,context){
  const errors=economyErrors(e,context?.repository);if(errors.length)return {ok:false,errors};
  const fail=code=>({ok:false,errors:[code]});
  if(!context||context.phase!=="OUVERT"||context.pause!==false)return fail("WORLD_CLOSED");
  if(!op||typeof op!=="object"||!/^TX-[A-Za-z0-9._-]+$/.test(op.id)||!/^CIT-\d{4,12}$/.test(op.actor_id)||!Array.isArray(context.verifiedActiveIds)||!context.verifiedActiveIds.includes(op.actor_id))return fail("INPUT_OR_IDENTITY");
  if(Object.hasOwn(e.transactions,op.id))return fail("DUPLICATE_TX");
  const n=JSON.parse(JSON.stringify(e));const sequence=Object.keys(n.transactions).length+1;
  if(op.kind==="GRANT"){
    if(Object.hasOwn(n.wallets,op.actor_id)||n.treasury<12)return fail("GRANT_UNAVAILABLE");
    n.wallets[op.actor_id]={balance:12};n.treasury-=12;n.transactions[op.id]={kind:"GRANT",sequence,citizen_id:op.actor_id,amount:12};
  }else if(op.kind==="SALE"){
    const offer=n.offers[op.offer_id],buyer=op.actor_id;
    if(!offer||offer.status!=="ACTIVE"||!n.shops[offer.shop_id]||n.shops[offer.shop_id].status!=="ACTIVE")return fail("OFFER_UNAVAILABLE");
    const seller=offer.seller_id,p=offer.price,tax=p>=3?1:0;
    if(seller===buyer||!context.verifiedActiveIds.includes(seller)||!n.wallets[buyer]||!n.wallets[seller]||n.wallets[buyer].balance<p)return fail("PARTIES_OR_FUNDS");
    const a=context.verifiedAcceptance;
    if(!a||a.buyer_id!==buyer||a.offer_id!==op.offer_id||a.price!==p||typeof a.ref!=="string"||a.ref!==op.acceptance_ref||!civicRef(a.ref,context.repository,13))return fail("ACCEPTANCE_MISSING");
    n.wallets[buyer].balance-=p;n.wallets[seller].balance+=p-tax;n.treasury+=tax;offer.status="CONSUMED";n.transactions[op.id]={kind:"SALE",sequence,offer_id:op.offer_id,buyer_id:buyer,seller_id:seller,price:p,tax,acceptance_ref:a.ref};
  }else return fail("UNKNOWN_OPERATION");
  n.revision++;const after=economyErrors(n,context.repository);if(after.length)return {ok:false,errors:after};
  return {ok:true,previewOnly:true,state:n};
}

export function civicChecks(s){
  const fail=[];const check=(name,ok)=>{if(!ok)fail.push(name)};
  if(!s||!s.routing||!s.atlas||!s.control||!s.registries)return {ok:false,fail:["SNAPSHOT_MISSING"]};
  const {routing:r,atlas:a,control:c,registries:g}=s;
  const records=x=>x!==null&&typeof x==="object"&&!Array.isArray(x);
  const empty=x=>records(x)&&Object.keys(x).length===0;
  const districts=new Map(a.districts.map(d=>[d.id,d]));
  const places=a.districts.flatMap(d=>d.institutions);
  check("CHARTER_VERSION",r.charter.version===c.charter_version&&s.identityTemplate.contract.version===r.charter.version&&s.charter.includes("**Version "+r.charter.version+" —"));
  check("ATLAS",districts.size===a.districts.length&&places.length===Object.keys(r.channels).length&&new Set(places.map(p=>p.key)).size===places.length&&new Set(places.map(p=>p.issue)).size===places.length&&places.every(p=>r.channels[p.key]?.issue===p.issue)&&a.districts.every(d=>d.neighbors.every(n=>n!==d.id&&districts.get(n)?.neighbors.includes(d.id))));
  check("HOUSING",a.housing.price_lum===0&&a.housing.optional===true&&a.housing.physical_tracking===false&&a.housing.eligible_districts.every(id=>districts.get(id)?.residential));
  check("PROFESSIONAL_BOUNDARY",c.professional_storage_enabled===false&&r.professional_boundary.professional_payload_import===false&&r.professional_boundary.civic_payload_export===false&&r.professional_boundary.task_tracking_in_civilization===false);
  check("NO_AUTOMATIC_RUNS",r.lifecycle.no_self_scheduling===true&&r.society.no_new_runs===true&&a.time.no_automatic_tick===true&&r.society.fictional_children.no_new_instances===true&&r.world.opening_human_only===true);
  check("REGISTERS",Object.values(r.society.registers).every(p=>records(g[p])));
  const e=g["society/ECONOMIE.json"];check("ECONOMY",economyErrors(e,r.installation.repository).length===0);
  const edu=g["society/EDUCATION.json"],cat=g["society/CATALOGUE.json"];
  check("EDUCATION",educationErrors(edu,r.installation.repository).length===0);
  check("VOCATIONS",vocationCatalogueErrors(s.vocationCatalogue,a).length===0);
  check("SKILL_DIRECTORY",s.orphanSkills===0&&directoryErrors(g["society/ANNUAIRE.json"],s.skillsProfiles,s.registeredIds,r.installation.repository).length===0);
  check("CATALOGUE_STRUCTURE",records(cat)&&records(cat.items)&&Number.isSafeInteger(cat.revision)&&cat.revision>=0);
  if(records(cat?.items))check("CATALOGUE_REFERENCES",Object.entries(cat.items).every(([k,v])=>/^OBJ-[A-Za-z0-9._-]+$/.test(k)&&records(v)&&/^CIT-\d{4,12}$/.test(v.author_id)&&["FICTION","OEUVRE_ORIGINALE","RESSOURCE_PUBLIQUE"].includes(v.kind)&&["ACTIVE","ARCHIVED"].includes(v.status)&&typeof v.source_url==="string"&&v.source_url.startsWith("https://")));
  check("LIFE_REGISTERS",lifeErrors(g["society/JEUX.json"],g["society/CREATIONS.json"],r.installation.repository).length===0);
  check("WORLD_REGISTERS",worldErrors(g["society/NATURE.json"],g["society/TRADITIONS.json"],g["society/REFLEXIONS.json"],a,r.installation.repository).length===0);
  check("SOCIAL_REGISTERS",socialErrors(g["society/CORRESPONDANCE.json"],g["society/LANGAGE.json"],g["society/SAVOIRS.json"],a,r.installation.repository).length===0);
  check("CIVIL_STATE",familyErrors(g["society/ETAT_CIVIL.json"],g["society/HABITAT.json"],a,r.installation.repository).length===0);
  check("PRODUCTION",replayProduction(g["society/PRODUCTION.json"],e,s.productionCatalogue,r.installation.repository).ok);
  check("MARKET_RECORDS",marketRecordsErrors(e,g["society/PRODUCTION.json"],r.installation.repository).length===0);
  check("GOVERNANCE",governanceErrors(g["society/DELIBERATIONS.json"],r.installation.repository).length===0);
  check("INFRASTRUCTURE",infrastructureErrors(s.infrastructure,a).length===0);
  check("SERVICE_DIRECTORY",serviceDirectoryErrors(s.serviceCatalogue,a,s.infrastructure).length===0);
  check("MUNICIPAL",municipalErrors(g["society/MUNICIPALITE.json"],g["society/DELIBERATIONS.json"],a,r.installation.repository).length===0);
  check("CROSS_REGISTRY",integrityErrors(s).length===0);
  check("ADMISSION_CONFIG",admissionErrors(s.admissions,r.installation.repository).length===0);
  if(c.phase==="PREPARATION"){
    check("ADMISSIONS_CLOSED",c.admission_enabled===false&&c.opening_date_local===null&&s.admissions.slots.length===0&&s.identityCount===0);
    check("OFFICES_VACANT",["coordinator","deputy","procedure_auditor"].every(k=>s.civic.offices[k]===null));
    check("EMPTY_FOUNDATION",[
    ["society/ETAT_CIVIL.json",["households","children","events"]],["society/ANNUAIRE.json",["profiles"]],["society/HABITAT.json",["residences"]],["society/ASSOCIATIONS.json",["clubs","memberships","events"]],["society/PATRIMOINE.json",["notices","events"]],["society/MUNICIPALITE.json",["proposals"]],["society/EDUCATION.json",["courses","enrollments"]],["society/CATALOGUE.json",["items"]],["society/ECONOMIE.json",["wallets","shops","offers","transactions"]],["society/JEUX.json",["games"]],["society/CREATIONS.json",["works","memberships","contributions"]],["society/NATURE.json",["gardens"]],["society/TRADITIONS.json",["customs"]],["society/REFLEXIONS.json",["questions","contributions"]],["society/CORRESPONDANCE.json",["threads","messages"]],["society/LANGAGE.json",["terms"]],["society/SAVOIRS.json",["lessons","reviews"]],["society/PRODUCTION.json",["entries"]],["society/DELIBERATIONS.json",["deliberations"]]
    ].every(([p,fields])=>g[p]&&fields.every(k=>empty(g[p][k]))));
  }
  return {ok:fail.length===0,fail};
}

export function overview(s,today){
  const validation=civicChecks(s);const g=s.registries;const count=x=>x&&typeof x==="object"?Object.keys(x).length:0;
  return {readOnly:true,phase:s.control.phase,calendar:calendar(s.control.opening_date_local,today),districts:s.atlas.districts.length,institutions:Object.keys(s.routing.channels).length,registeredCards:s.identityCount,identityEligibility:"not verified by this local dashboard",residences:count(g["society/HABITAT.json"].residences),households:count(g["society/ETAT_CIVIL.json"].households),fictionalChildren:count(g["society/ETAT_CIVIL.json"].children),clubs:count(g["society/ASSOCIATIONS.json"].clubs),culturalItems:count(g["society/CATALOGUE.json"].items),courses:count(g["society/EDUCATION.json"].courses),games:count(g["society/JEUX.json"].games),collaborativeWorks:count(g["society/CREATIONS.json"].works),treasuryLUM:g["society/ECONOMIE.json"].treasury,validation};
}
