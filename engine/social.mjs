import {civicRef} from "./life.mjs";

export function routeBetween(atlas,from,to){
 if(!atlas||!Array.isArray(atlas.districts))return null;
 const graph=new Map(atlas.districts.map(d=>[d.id,d.neighbors]));
 if(!graph.has(from)||!graph.has(to)||[...graph.values()].some(n=>!Array.isArray(n)||n.some(k=>!graph.has(k))))return null;
 const queue=[[from]],seen=new Set([from]);
 while(queue.length){const path=queue.shift(),last=path.at(-1);if(last===to)return {districts:path,steps:path.length-1,priceLUM:0,narrativeOnly:true};
 for(const n of graph.get(last))if(!seen.has(n)){seen.add(n);queue.push([...path,n])}}
 return null;
}

export function socialErrors(post,lang,knowledge,atlas,repository){
 const fail=[],obj=x=>x!==null&&typeof x==="object"&&!Array.isArray(x),cit=x=>typeof x==="string"&&/^CIT-\d{4,12}$/.test(x),str=(x,n=160)=>typeof x==="string"&&x.trim().length>0&&x.length<=n,rev=x=>obj(x)&&x.schema_version===1&&Number.isSafeInteger(x.revision)&&x.revision>=0;
 if(!rev(post)||!obj(post.threads)||!obj(post.messages)||!rev(lang)||!obj(lang.terms)||!rev(knowledge)||!obj(knowledge.lessons)||!obj(knowledge.reviews))return ["SOCIAL_REGISTRY_STRUCTURE"];
 const receipts=new Set(),unique=ref=>{if(receipts.has(ref))fail.push("SOCIAL_REF_REUSED");receipts.add(ref)};
 const active=new Map(),pending=new Set(),pairs=new Set(),threads=post.threads;
 for(const [id,t] of Object.entries(threads)){
  if(!/^COR-[A-Za-z0-9._-]+$/.test(id)||!obj(t)||!cit(t.from_id)||!cit(t.to_id)||t.from_id===t.to_id||!["PENDING","OPEN","DECLINED","CLOSED"].includes(t.status)||!civicRef(t.invitation_ref,repository,22)){fail.push("THREAD_INVALID");continue}
  unique(t.invitation_ref);
  const pair=[t.from_id,t.to_id].sort().join("|");
  if(["PENDING","OPEN"].includes(t.status)){if(pairs.has(pair))fail.push("DUPLICATE_THREAD");pairs.add(pair)}
  if(t.status==="PENDING"){if(pending.has(t.from_id))fail.push("MULTIPLE_PENDING");pending.add(t.from_id);if(t.response_ref!==null||t.closed_by!==null||t.closure_ref!==null)fail.push("THREAD_STATE")}
  if(t.status==="OPEN"){for(const p of [t.from_id,t.to_id]){active.set(p,(active.get(p)??0)+1);if(active.get(p)>3)fail.push("TOO_MANY_OPEN_THREADS")}if(!civicRef(t.response_ref,repository,22)||t.closed_by!==null||t.closure_ref!==null)fail.push("THREAD_STATE");else unique(t.response_ref)}
  if(t.status==="DECLINED"){if(!civicRef(t.response_ref,repository,22)||t.closed_by!==null||t.closure_ref!==null)fail.push("THREAD_STATE");else unique(t.response_ref)}
  if(t.status==="CLOSED"){if(t.response_ref!==null){if(!civicRef(t.response_ref,repository,22))fail.push("THREAD_STATE");else unique(t.response_ref)}if(![t.from_id,t.to_id].includes(t.closed_by)||!civicRef(t.closure_ref,repository,22))fail.push("THREAD_STATE");else unique(t.closure_ref)}
 }
 const seqs=new Map();
 for(const [id,m] of Object.entries(post.messages)){
  const t=obj(m)&&Object.hasOwn(threads,m.thread_id)?threads[m.thread_id]:null;
  if(!/^LET-[A-Za-z0-9._-]+$/.test(id)||!obj(t)||!["OPEN","CLOSED"].includes(t.status)||!civicRef(t.response_ref,repository,22)||![t.from_id,t.to_id].includes(m.author_id)||!Number.isSafeInteger(m.sequence)||m.sequence<1||!civicRef(m.source_ref,repository,22)){fail.push("LETTER_INVALID");continue}
  unique(m.source_ref);if(!seqs.has(m.thread_id))seqs.set(m.thread_id,[]);seqs.get(m.thread_id).push(m.sequence);
 }
 for(const list of seqs.values()){list.sort((a,b)=>a-b);if(list.some((v,i)=>v!==i+1))fail.push("LETTER_SEQUENCE")}
 for(const [id,t] of Object.entries(lang.terms)){
  if(!/^MOT-[A-Za-z0-9._-]+$/.test(id)||!obj(t)||!cit(t.author_id)||!str(t.term,80)||!str(t.language,60)||!str(t.meaning,600)||!["PROPOSED","ARCHIVED"].includes(t.status)||!civicRef(t.source_ref,repository,10)){fail.push("TERM_INVALID");continue}
  unique(t.source_ref);
 }
 const reviewPairs=new Set(),lessons=knowledge.lessons;
 for(const [id,l] of Object.entries(lessons)){
  if(!/^SAV-[A-Za-z0-9._-]+$/.test(id)||!obj(l)||!cit(l.author_id)||!str(l.title)||!str(l.domain,80)||!["DECLARED","ARCHIVED"].includes(l.status)||!civicRef(l.source_ref,repository,5)){fail.push("LESSON_INVALID");continue}
  unique(l.source_ref);
  if(l.supersedes!==null){const p=Object.hasOwn(lessons,l.supersedes)?lessons[l.supersedes]:null;if(l.supersedes===id||!obj(p)||p.author_id!==l.author_id||p.status!=="ARCHIVED"||p.domain!==l.domain)fail.push("LESSON_REVISION")}
 }
 const done=new Set();
 for(const id of Object.keys(lessons)){let p=id;const seen=new Set();while(p!==null&&Object.hasOwn(lessons,p)&&!done.has(p)){if(seen.has(p)){fail.push("LESSON_CYCLE");break}seen.add(p);p=lessons[p]?.supersedes??null}for(const k of seen)done.add(k)}
 const successors=new Set();for(const l of Object.values(lessons)){if(l?.supersedes!==null&&l?.supersedes!==undefined){if(successors.has(l.supersedes))fail.push("LESSON_FORK");successors.add(l.supersedes)}}
 for(const [id,v] of Object.entries(knowledge.reviews)){
  const l=obj(v)&&Object.hasOwn(lessons,v.lesson_id)?lessons[v.lesson_id]:null;
  if(!/^REV-[A-Za-z0-9._-]+$/.test(id)||!obj(l)||!cit(v.reviewer_id)||v.reviewer_id===l.author_id||!["SUPPORT","QUALIFY","CHALLENGE"].includes(v.kind)||!["ARGUMENT","PUBLIC_SOURCE","CIVIC_EXERCISE"].includes(v.basis)||!civicRef(v.source_ref,repository,5)){fail.push("REVIEW_INVALID");continue}
  unique(v.source_ref);const pair=v.lesson_id+"|"+v.reviewer_id;if(reviewPairs.has(pair))fail.push("REVIEW_DUPLICATE");reviewPairs.add(pair);
  if(v.kind==="SUPPORT"&&v.basis==="ARGUMENT")fail.push("SUPPORT_WITHOUT_EVIDENCE");
 }
 if(!atlas||!Array.isArray(atlas.services)||!Array.isArray(atlas.districts))fail.push("SERVICES_STRUCTURE");
 else {const ids=new Set(),districts=new Set(atlas.districts.map(d=>d.id)),issues=new Set(atlas.districts.flatMap(d=>d.institutions.map(x=>x.issue)));for(const v of atlas.services){if(!obj(v)||!str(v.id,60)||ids.has(v.id)||!districts.has(v.district_id)||!issues.has(v.issue)||v.free!==true||!str(v.name)||!str(v.category))fail.push("SERVICE_INVALID");else ids.add(v.id)}}
 return [...new Set(fail)];
}

export function knowledgeView(knowledge,lessonId){
 if(!knowledge?.lessons||!Object.hasOwn(knowledge.lessons,lessonId))return null;
 const l=knowledge.lessons[lessonId],reviews=Object.values(knowledge.reviews??{}).filter(r=>r?.lesson_id===lessonId);
 return {status:l.status==="ARCHIVED"?"ARCHIVED":reviews.some(r=>r.kind==="CHALLENGE")?"DISPUTED":reviews.some(r=>r.kind==="QUALIFY")?"QUALIFIED":reviews.length?"REVIEWED":"DECLARED",reviewCount:reviews.length,truthCertified:false};
}
