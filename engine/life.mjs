export function civicRef(ref,repository,issue){
 // Reserved local namespace; legacy repository references are unchanged.
 if(typeof repository==="string"&&/^local\/[a-f0-9]{32}$/.test(repository)){
  const prefix="civ://"+repository.slice(6)+"/channels/"+issue+"/events/";
  return Number.isSafeInteger(issue)&&issue>0&&typeof ref==="string"&&ref.startsWith(prefix)&&/^[1-9]\d*$/.test(ref.slice(prefix.length));
 }
 const prefix="https://github.com/"+repository+"/issues/"+issue+"#issuecomment-";
 return typeof repository==="string"&&/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repository)&&Number.isSafeInteger(issue)&&issue>0&&typeof ref==="string"&&ref.startsWith(prefix)&&/^[0-9]+$/.test(ref.slice(prefix.length));
}

function gameRules(kind){
 return kind==="MORPION"?{width:3,height:3,win:3,gravity:false}:kind==="PUISSANCE4"?{width:7,height:6,win:4,gravity:true}:null;
}

function targetCell(board,rules,cell){
 if(!Number.isSafeInteger(cell)||cell<0||cell>=(rules.gravity?rules.width:board.length))return -1;
 if(!rules.gravity)return board[cell]===null?cell:-1;
 for(let row=rules.height-1;row>=0;row--){const i=row*rules.width+cell;if(board[i]===null)return i}
 return -1;
}

function hasLine(board,rules,cell,mark){
 const row=Math.floor(cell/rules.width),col=cell%rules.width;
 for(const [dr,dc] of [[0,1],[1,0],[1,1],[1,-1]]){
  let count=1;
  for(const sign of [-1,1]){let r=row+dr*sign,c=col+dc*sign;while(r>=0&&r<rules.height&&c>=0&&c<rules.width&&board[r*rules.width+c]===mark){count++;r+=dr*sign;c+=dc*sign}}
  if(count>=rules.win)return true;
 }
 return false;
}

export function replayGame(game,repository){
 const fail=error=>({ok:false,error}),cit=id=>typeof id==="string"&&/^CIT-\d{4,12}$/.test(id),rules=gameRules(game?.kind);
 if(!game||!rules||!cit(game.x_id)||!cit(game.o_id)||game.x_id===game.o_id||!Array.isArray(game.moves)||game.moves.length>rules.width*rules.height||!civicRef(game.invitation_ref,repository,19)||!civicRef(game.acceptance_ref,repository,19)||game.invitation_ref===game.acceptance_ref)return fail("GAME_HEADER");
 if(!["ACTIVE","FINISHED","ABANDONED"].includes(game.status))return fail("GAME_STATUS");
 const board=Array(rules.width*rules.height).fill(null),refs=new Set([game.invitation_ref,game.acceptance_ref]);
 let winner=null;
 for(let i=0;i<game.moves.length;i++){
  const m=game.moves[i],mark=i%2===0?"X":"O",actor=mark==="X"?game.x_id:game.o_id;
  if(winner!==null)return fail("MOVE_AFTER_WIN");
  const cell=targetCell(board,rules,m?.cell);
  if(!m||m.citizen_id!==actor||cell<0||!civicRef(m.source_ref,repository,19)||refs.has(m.source_ref))return fail("MOVE_INVALID");
  board[cell]=mark;refs.add(m.source_ref);if(hasLine(board,rules,cell,mark))winner=mark;
 }
 const result=winner??(game.moves.length===board.length?"DRAW":null);
 if(game.status==="ABANDONED"){
  if(result!==null||![game.x_id,game.o_id].includes(game.withdrawn_by)||!civicRef(game.withdrawal_ref,repository,19)||refs.has(game.withdrawal_ref)||game.result!=="ABANDONED")return fail("WITHDRAWAL_INVALID");
 }else if(game.withdrawn_by!==null||game.withdrawal_ref!==null||game.result!==result||game.status!==(result===null?"ACTIVE":"FINISHED"))return fail("RESULT_MISMATCH");
 return {ok:true,board,result:game.result,next:game.status==="ACTIVE"?(game.moves.length%2===0?game.x_id:game.o_id):null};
}

export function previewMove(game,op,context){
 const fail=error=>({ok:false,error}),r=replayGame(game,context?.repository);if(!r.ok)return r;
 if(context.phase!=="OUVERT"||context.pause!==false||game.status!=="ACTIVE")return fail("WORLD_OR_GAME_CLOSED");
 if(!op||op.citizen_id!==r.next||!Array.isArray(context.verifiedActiveIds)||![game.x_id,game.o_id].every(x=>context.verifiedActiveIds.includes(x)))return fail("ACTOR_OR_TURN");
 const a=context.verifiedMove,rules=gameRules(game.kind),cell=targetCell(r.board,rules,op.cell);
 if(!a||a.citizen_id!==op.citizen_id||a.cell!==op.cell||a.source_ref!==op.source_ref||!civicRef(op.source_ref,context.repository,19)||cell<0)return fail("MOVE_OR_RECEIPT");
 const n=JSON.parse(JSON.stringify(game));n.moves.push({citizen_id:op.citizen_id,cell:op.cell,source_ref:op.source_ref});
 const board=r.board.slice(),mark=op.citizen_id===game.x_id?"X":"O";board[cell]=mark;
 n.result=hasLine(board,rules,cell,mark)?mark:n.moves.length===board.length?"DRAW":null;n.status=n.result===null?"ACTIVE":"FINISHED";
 const after=replayGame(n,context.repository);return after.ok?{ok:true,previewOnly:true,state:n,board:after.board}:after;
}

export function lifeErrors(games,creations,repository){
 const fail=[],obj=x=>x!==null&&typeof x==="object"&&!Array.isArray(x),cit=x=>typeof x==="string"&&/^CIT-\d{4,12}$/.test(x),rev=x=>obj(x)&&x.schema_version===1&&Number.isSafeInteger(x.revision)&&x.revision>=0;
 if(!rev(games)||!obj(games.games)||!rev(creations)||!["works","memberships","contributions"].every(k=>obj(creations[k])))return ["LIFE_REGISTRY_STRUCTURE"];
 const active=new Set(),receipts=new Set();
 for(const [id,g] of Object.entries(games.games)){
  const r=replayGame(g,repository);if(!/^JEU-[A-Za-z0-9._-]+$/.test(id)||!r.ok){fail.push("GAME_INVALID");continue}
  for(const ref of [g.invitation_ref,g.acceptance_ref,...g.moves.map(m=>m.source_ref),...(g.withdrawal_ref?[g.withdrawal_ref]:[])]){if(receipts.has(ref))fail.push("GAME_RECEIPT_REUSED");receipts.add(ref)}
  if(g.status==="ACTIVE")for(const p of [g.x_id,g.o_id]){if(active.has(p))fail.push("MULTIPLE_ACTIVE_GAMES");active.add(p)}
 }
 return [...new Set([...fail,...creationErrors(creations,repository)])];
}

export function creationErrors(c,repository){
 const map=x=>x!==null&&typeof x==="object"&&!Array.isArray(x);
 const exact=(x,keys)=>map(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
 const cit=x=>typeof x==="string"&&/^CIT-\d{4,12}$/.test(x);
 const id=(x,p)=>typeof x==="string"&&new RegExp("^"+p+"-[A-Za-z0-9][A-Za-z0-9._-]{0,79}$").test(x);
 if(!map(c)||c.schema_version!==1||!Number.isSafeInteger(c.revision)||c.revision<0||!["works","memberships","contributions"].every(k=>map(c[k]))||Object.keys(c).some(k=>!["schema_version","revision","works","memberships","contributions","note"].includes(k))||Object.hasOwn(c,"note")&&(typeof c.note!=="string"||c.note.length>600))return ["CREATION_HEADER"];
 const errors=new Set(),open=new Set(),refs=new Set();
 const receipt=(r,issue)=>{if(!civicRef(r,repository,issue)){errors.add("CREATION_RECEIPT");return}if(refs.has(r))errors.add("CREATION_REF_REUSED");refs.add(r)};
 for(const [k,w] of Object.entries(c.works)){
  if(!id(k,"CREA")||!map(w)||!["OPEN","CLOSED","ARCHIVED"].includes(w.status)||!exact(w,["founder_id","title","issue","proposal_ref","status",...(w.status==="OPEN"?[]:["closure_ref"])])||!cit(w.founder_id)||typeof w.title!=="string"||!w.title.trim()||w.title.length>160||![8,9,19].includes(w.issue)){errors.add("CREATION_INVALID");continue}
  receipt(w.proposal_ref,w.issue);
  if(w.status==="OPEN"){if(open.has(w.founder_id))errors.add("MULTIPLE_OPEN_CREATIONS");open.add(w.founder_id)}
  else receipt(w.closure_ref,w.issue);
  const m=c.memberships[k+"|"+w.founder_id];
  if(!map(m)||m.consent_ref!==w.proposal_ref)errors.add("CREATION_FOUNDER_MEMBERSHIP");
 }
 for(const [k,m] of Object.entries(c.memberships)){
  const w=map(m)&&typeof m.work_id==="string"&&Object.hasOwn(c.works,m.work_id)?c.works[m.work_id]:null;
  if(!map(w)||!exact(m,["work_id","citizen_id","status","consent_ref",...(Object.hasOwn(m,"history")?["history"]:[])])||!cit(m.citizen_id)||k!==m.work_id+"|"+m.citizen_id||!["JOINED","LEFT"].includes(m.status)){errors.add("MEMBERSHIP_INVALID");continue}
  if(!(m.citizen_id===w.founder_id&&m.consent_ref===w.proposal_ref))receipt(m.consent_ref,w.issue);
  let status="JOINED";
  if(Object.hasOwn(m,"history")){
   if(!Array.isArray(m.history)||m.history.length===0){errors.add("MEMBERSHIP_HISTORY");continue}
   for(const event of m.history){
    if(!exact(event,["status","source_ref"])||event.status!==(status==="JOINED"?"LEFT":"JOINED")){errors.add("MEMBERSHIP_HISTORY");break}
    receipt(event.source_ref,w.issue);status=event.status;
   }
  }
  if(m.status!==status)errors.add("MEMBERSHIP_HISTORY");
 }
 for(const [k,v] of Object.entries(c.contributions)){
  const w=map(v)&&typeof v.work_id==="string"&&Object.hasOwn(c.works,v.work_id)?c.works[v.work_id]:null,m=map(v)&&typeof v.work_id==="string"&&cit(v.citizen_id)?c.memberships[v.work_id+"|"+v.citizen_id]:null;
  if(!id(k,"PART")||!map(w)||!map(m)||!map(v)||!["PUBLISHED","WITHDRAWN"].includes(v.status)||!exact(v,["work_id","citizen_id","status","source_ref",...(v.status==="WITHDRAWN"?["withdrawal_ref"]:[])])||!cit(v.citizen_id)||!civicRef(v.source_ref,repository,w.issue)){errors.add("CONTRIBUTION_INVALID");continue}
  receipt(v.source_ref,w.issue);if(v.status==="WITHDRAWN")receipt(v.withdrawal_ref,w.issue);
 }
 return [...errors].sort();
}
