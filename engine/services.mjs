import {infrastructureErrors,siteRoute} from "./urbanism.mjs";
const map=x=>x!==null&&typeof x==="object"&&!Array.isArray(x);
const exact=(x,keys)=>map(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const token=x=>typeof x==="string"&&/^[A-Z][A-Z0-9_]{0,80}$/.test(x);
const categories=["CORRESPONDANCE","MOBILITE","QUOTIDIEN","ENVIRONNEMENT","LOISIRS","APPRENTISSAGE","CULTURE","CIVIQUE"];
const keys=["id","title","category","site_id","service_id","channel","free","optional"];
const requiredInstitutions=["library","arts","education","solidarity","urban_life","justice","municipal","clubs"];
const compare=(a,b)=>a<b?-1:a>b?1:0;
export function serviceDirectoryErrors(c,atlas,infrastructure){
 if(infrastructureErrors(infrastructure,atlas).length)return ["SERVICE_INFRASTRUCTURE"];
 if(!exact(c,["schema_version","fictional","activities"])||c.schema_version!==1||c.fictional!==true||!Array.isArray(c.activities)||!c.activities.length)return ["SERVICE_DIRECTORY_HEADER"];
 const sites=new Map(infrastructure.sites.map(s=>[s.id,s])),services=new Map(atlas.services.map(s=>[s.id,s])),channels=new Map(atlas.districts.flatMap(d=>d.institutions).map(i=>[i.key,i.issue]));
 const issueIds=[...channels.values()];
 if(issueIds.some(n=>!Number.isSafeInteger(n)||n<1)||new Set(issueIds).size!==issueIds.length||[...channels.keys()].some(k=>!/^[a-z][a-z_]{0,80}$/.test(k))||[...services.values()].some(s=>!issueIds.includes(s.issue)))return ["SERVICE_CHANNELS"];
 const ids=new Set(),covered=new Set(),coveredChannels=new Set(),errors=new Set();
 for(const a of c.activities){
  if(!exact(a,keys)||!token(a.id)||ids.has(a.id)||typeof a.title!=="string"||!a.title.trim()||a.title.length>160||!categories.includes(a.category)||typeof a.channel!=="string"||!channels.has(a.channel)||!token(a.site_id)||!sites.has(a.site_id)||a.free!==true||a.optional!==true){errors.add("SERVICE_ACTIVITY");continue}
  ids.add(a.id);const site=sites.get(a.site_id);
  if(a.service_id!==null){
   const service=services.get(a.service_id);
   if(!token(a.service_id)||!service||!site.services.includes(a.service_id)||channels.get(a.channel)!==service.issue){errors.add("SERVICE_BINDING");continue}
   covered.add(a.service_id);
  }else if(!site.institutions.includes(a.channel)){errors.add("SERVICE_BINDING");continue}
  coveredChannels.add(a.channel);
 }
 if(covered.size!==services.size||requiredInstitutions.some(k=>!coveredChannels.has(k)))errors.add("SERVICE_COVERAGE");
 return [...errors].sort();
}
function publicActivity(a,atlas,infrastructure){
 const site=infrastructure.sites.find(s=>s.id===a.site_id),channel=atlas.districts.flatMap(d=>d.institutions).find(i=>i.key===a.channel);
 return {id:a.id,title:a.title,category:a.category,siteId:site.id,siteName:site.name,districtId:site.district_id,serviceId:a.service_id,channel:a.channel,issue:channel.issue,priceLUM:0,optional:true};
}
// Public directory only. Reject unknown filters instead of silently ignoring them.
// Starting points are named public sites, never a citizen position.
export function findServices(c,atlas,infrastructure,filters={}){
 if(serviceDirectoryErrors(c,atlas,infrastructure).length)return null;
 const allowed=["category","district_id","service_id","channel","from_site"];
 if(!map(filters)||Object.keys(filters).some(k=>!allowed.includes(k))||Object.values(filters).some(v=>typeof v!=="string"))return null;
 const has=k=>Object.hasOwn(filters,k);
 if(has("category")&&!categories.includes(filters.category)||has("district_id")&&!atlas.districts.some(d=>d.id===filters.district_id)||has("service_id")&&!atlas.services.some(s=>s.id===filters.service_id)||has("channel")&&!atlas.districts.some(d=>d.institutions.some(i=>i.key===filters.channel))||has("from_site")&&!infrastructure.sites.some(s=>s.id===filters.from_site))return null;
 const rows=[];
 for(const a of c.activities){
  const site=infrastructure.sites.find(s=>s.id===a.site_id);
  if(has("category")&&a.category!==filters.category||has("district_id")&&site.district_id!==filters.district_id||has("service_id")&&a.service_id!==filters.service_id||has("channel")&&a.channel!==filters.channel)continue;
  const row=publicActivity(a,atlas,infrastructure);
  if(has("from_site")){
   const route=siteRoute(infrastructure,atlas,filters.from_site,a.site_id);
   if(!route)return null;row.links=route.links;row.districts=route.districts;row.hops=route.links.length;
  }
  rows.push(row);
 }
 rows.sort((a,b)=>(a.hops??0)-(b.hops??0)||compare(a.id,b.id));
 return {readOnly:true,narrativeOnly:true,authorization:false,activities:rows};
}
// An explicitly requested sequence of fictional public places. No schedule,
// recommendation to execute, identity, registry, payment or completion receipt.
export function previewOuting(c,atlas,infrastructure,request){
 if(serviceDirectoryErrors(c,atlas,infrastructure).length||!exact(request,["from_site","activity_ids"])||!token(request.from_site)||!infrastructure.sites.some(s=>s.id===request.from_site)||!Array.isArray(request.activity_ids)||request.activity_ids.length<1||request.activity_ids.length>8||!request.activity_ids.every(token)||new Set(request.activity_ids).size!==request.activity_ids.length)return null;
 const byId=new Map(c.activities.map(a=>[a.id,a])),stops=[];let from=request.from_site,hops=0;
 for(const id of request.activity_ids){
  const a=byId.get(id);if(!a)return null;
  const route=siteRoute(infrastructure,atlas,from,a.site_id);if(!route)return null;
  stops.push({activity:publicActivity(a,atlas,infrastructure),route});hops+=route.links.length;from=a.site_id;
 }
 return {previewOnly:true,narrativeOnly:true,authorization:false,priceLUM:0,hops,stops};
}
