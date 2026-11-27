import {civicRef} from "./life.mjs";

export function worldErrors(nature,traditions,thought,atlas,repository){
 const fail=[],obj=x=>x!==null&&typeof x==="object"&&!Array.isArray(x),cit=x=>typeof x==="string"&&/^CIT-\d{4,12}$/.test(x),str=(x,max=160)=>typeof x==="string"&&x.trim().length>0&&x.length<=max,rev=x=>obj(x)&&x.schema_version===1&&Number.isSafeInteger(x.revision)&&x.revision>=0;
 if(!rev(nature)||!obj(nature.gardens)||!rev(traditions)||!obj(traditions.customs)||!rev(thought)||!["questions","contributions"].every(k=>obj(thought[k])))return ["WORLD_REGISTRY_STRUCTURE"];
 if(!obj(atlas)||!Array.isArray(atlas.districts))return ["WORLD_ATLAS"];
 const districts=new Set(atlas.districts.map(d=>d.id)),refs=new Set(),gardens=new Set(),customs=new Set(),questions=new Set();
 const unique=ref=>{if(refs.has(ref))fail.push("WORLD_REF_REUSED");refs.add(ref)};
 for(const [id,g] of Object.entries(nature.gardens)){
  if(!/^JAR-[A-Za-z0-9._-]+$/.test(id)||!obj(g)||!cit(g.author_id)||!districts.has(g.district_id)||!str(g.title)||!str(g.description,600)||!["IDEA","ARCHIVED"].includes(g.status)||!civicRef(g.source_ref,repository,15)){fail.push("GARDEN_INVALID");continue}
  unique(g.source_ref);
  if(g.status==="IDEA"){if(gardens.has(g.author_id))fail.push("MULTIPLE_GARDEN_IDEAS");gardens.add(g.author_id)}
 }
 for(const [id,t] of Object.entries(traditions.customs)){
  if(!/^TRAD-[A-Za-z0-9._-]+$/.test(id)||!obj(t)||!cit(t.author_id)||!str(t.title)||!str(t.description,600)||!["ALL","Printemps","Été","Automne","Hiver"].includes(t.season)||!["PROPOSED","PRACTICED","ARCHIVED"].includes(t.status)||!civicRef(t.proposal_ref,repository,4)){fail.push("TRADITION_INVALID");continue}
  unique(t.proposal_ref);
  if(t.status!=="ARCHIVED"){if(customs.has(t.author_id))fail.push("MULTIPLE_TRADITIONS");customs.add(t.author_id)}
  if(t.status==="PRACTICED"){
   if(!civicRef(t.practice_ref,repository,4)||t.practice_ref===t.proposal_ref)fail.push("TRADITION_UNATTESTED");
   else unique(t.practice_ref);
  }else if(t.status==="PROPOSED"&&t.practice_ref!==null)fail.push("TRADITION_UNATTESTED");
  else if(t.status==="ARCHIVED"&&t.practice_ref!==null){if(!civicRef(t.practice_ref,repository,4)||t.practice_ref===t.proposal_ref)fail.push("TRADITION_UNATTESTED");else unique(t.practice_ref)}
 }
 for(const [id,q] of Object.entries(thought.questions)){
  if(!/^REFL-[A-Za-z0-9._-]+$/.test(id)||!obj(q)||!cit(q.author_id)||!str(q.title)||!["OPEN","ARCHIVED"].includes(q.status)||!civicRef(q.source_ref,repository,20)){fail.push("QUESTION_INVALID");continue}
  unique(q.source_ref);
  if(q.status==="OPEN"){if(questions.has(q.author_id))fail.push("MULTIPLE_OPEN_QUESTIONS");questions.add(q.author_id)}
 }
 for(const [id,p] of Object.entries(thought.contributions)){
  if(!/^ARG-[A-Za-z0-9._-]+$/.test(id)||!obj(p)||!cit(p.author_id)||!Object.hasOwn(thought.questions,p.question_id)||!["HYPOTHESIS","OBJECTION","COUNTEREXAMPLE","SYNTHESIS","REVISION"].includes(p.kind)||!civicRef(p.source_ref,repository,20)){fail.push("ARGUMENT_INVALID");continue}
  unique(p.source_ref);
  if(p.responds_to!==null&&(!Object.hasOwn(thought.contributions,p.responds_to)||p.responds_to===id||thought.contributions[p.responds_to]?.question_id!==p.question_id))fail.push("ARGUMENT_REFERENCE");
  if(p.kind==="REVISION"&&(p.responds_to===null||thought.contributions[p.responds_to]?.author_id!==p.author_id))fail.push("REVISION_OTHER_AUTHOR");
 }
 const nodes=thought.contributions,done=new Set();
 for(const id of Object.keys(nodes)){
  let p=id;const seen=new Set();
  while(p!==null&&Object.hasOwn(nodes,p)&&!done.has(p)){if(seen.has(p)){fail.push("ARGUMENT_CYCLE");break}seen.add(p);p=nodes[p]?.responds_to??null}
  for(const k of seen)done.add(k);
 }
 return [...new Set(fail)];
}

export function dashboardProjection(s,overview){
 const copy=JSON.parse(JSON.stringify(overview));
 const a=s.atlas,counts=s.registries["society/HABITAT.json"].residences,countsByDistrict={};
 for(const d of a.districts)countsByDistrict[d.id]=0;
 for(const p of Object.values(counts))if(p?.status==="ACTIVE"&&Object.hasOwn(countsByDistrict,p.district_id))countsByDistrict[p.district_id]++;
 const count=x=>Object.keys(x??{}).length;
 return {schema_version:1,readOnly:true,world:a.world,phase:copy.phase,calendar:copy.calendar,counts:{registeredCards:copy.registeredCards,residences:copy.residences,households:copy.households,fictionalChildren:copy.fictionalChildren,clubs:copy.clubs,culturalItems:copy.culturalItems,courses:copy.courses,games:copy.games,collaborativeWorks:copy.collaborativeWorks,gardenIdeas:count(s.registries["society/NATURE.json"].gardens),traditions:count(s.registries["society/TRADITIONS.json"].customs),reflectionQuestions:count(s.registries["society/REFLEXIONS.json"].questions),correspondenceThreads:count(s.registries["society/CORRESPONDANCE.json"].threads),languageTerms:count(s.registries["society/LANGAGE.json"].terms),knowledgeLessons:count(s.registries["society/SAVOIRS.json"].lessons),publicServices:a.services.length,publicSites:Array.isArray(s.infrastructure?.sites)?s.infrastructure.sites.length:0,publicActivities:Array.isArray(s.serviceCatalogue?.activities)?s.serviceCatalogue.activities.length:0,productionEvents:count(s.registries["society/PRODUCTION.json"]?.entries),deliberations:count(s.registries["society/DELIBERATIONS.json"]?.deliberations),treasuryLUM:copy.treasuryLUM},districts:a.districts.map(d=>({id:d.id,name:d.name,residential:d.residential,registeredActiveResidences:countsByDistrict[d.id],institutions:d.institutions.map(i=>({title:i.title,issue:i.issue})),publicPlaces:d.public_places})),validation:{ok:copy.validation.ok,fail:copy.validation.fail},note:"Registry counts are not certified active citizens or presence; public site and activity counts are static catalogue entries. No personal records."};
}
