import { replayGame, previewMove, lifeErrors } from "./life.mjs";

function lifeSelftest(){
 const cases=[],test=(name,f)=>{try{cases.push({name,pass:f()===true})}catch(e){cases.push({name,pass:false,error:String(e)})}};
 const repo="example/civ",A="CIT-9001",B="CIT-9002",C="CIT-9003",ref=(i,n)=>"https://github.com/"+repo+"/issues/"+i+"#issuecomment-"+n;
 const game={kind:"MORPION",x_id:A,o_id:B,invitation_ref:ref(19,1),acceptance_ref:ref(19,2),status:"ACTIVE",moves:[],result:null,withdrawn_by:null,withdrawal_ref:null};
 const move=(g,cell,n,id=replayGame(g,repo).next)=>{const op={citizen_id:id,cell,source_ref:ref(19,n)};return previewMove(g,op,{repository:repo,phase:"OUVERT",pause:false,verifiedActiveIds:[A,B,C],verifiedMove:op})};
 const next=move(game,0,3);
 let win=game;for(const [i,cell] of [0,3,1,4,2].entries()){const x=move(win,cell,10+i);if(!x.ok)throw Error(x.error);win=x.state}
 let draw=game;for(const [i,cell] of [0,1,2,4,3,5,7,6,8].entries()){const x=move(draw,cell,30+i);if(!x.ok)throw Error(x.error);draw=x.state}
 const games={schema_version:1,revision:0,games:{}},creations={schema_version:1,revision:0,works:{},memberships:{},contributions:{}};
 const work={...creations,works:{"CREA-X":{founder_id:A,title:"Synthetic example",issue:9,proposal_ref:ref(9,1),status:"OPEN"}},memberships:{[`CREA-X|${A}`]:{work_id:"CREA-X",citizen_id:A,status:"JOINED",consent_ref:ref(9,1)}},contributions:{"PART-X":{work_id:"CREA-X",citizen_id:A,status:"PUBLISHED",source_ref:ref(9,2)}}};
 test("empty game",()=>replayGame(game,repo).next===A);
 test("move",()=>next.ok&&next.board[0]==="X"&&replayGame(next.state,repo).next===B);
 test("pure preview",()=>game.moves.length===0);
 test("wrong player",()=>!move(game,0,4,B).ok);
 test("occupied cell",()=>!move(next.state,0,4).ok);
 test("invalid cell",()=>!move(game,9,4).ok);
 test("winning row",()=>win.status==="FINISHED"&&win.result==="X");
 test("no move after win",()=>!move(win,8,80,A).ok);
 test("draw",()=>draw.status==="FINISHED"&&draw.result==="DRAW");
 test("fabricated result",()=>!replayGame({...game,status:"FINISHED",result:"X"},repo).ok);
 test("duplicate receipt",()=>!move(next.state,1,3).ok);
 test("wrong repository",()=>!replayGame(game,"example/other").ok);
 test("same player twice",()=>!replayGame({...game,o_id:A},repo).ok);
 test("no child participant",()=>!replayGame({...game,o_id:"FIC-ENF-X"},repo).ok);
 test("invalid acceptance",()=>!replayGame({...game,acceptance_ref:ref(19,1)},repo).ok);
 test("withdrawal",()=>replayGame({...next.state,status:"ABANDONED",result:"ABANDONED",withdrawn_by:A,withdrawal_ref:ref(19,80)},repo).ok);
 test("withdrawal by stranger",()=>!replayGame({...game,status:"ABANDONED",result:"ABANDONED",withdrawn_by:C,withdrawal_ref:ref(19,80)},repo).ok);
 const op={citizen_id:A,cell:0,source_ref:ref(19,3)},ctx={repository:repo,phase:"OUVERT",pause:false,verifiedActiveIds:[A,B],verifiedMove:op};
 test("paused world",()=>!previewMove(game,op,{...ctx,pause:true}).ok);
 test("closed world",()=>!previewMove(game,op,{...ctx,phase:"PREPARATION"}).ok);
 test("unverified participant",()=>!previewMove(game,op,{...ctx,verifiedActiveIds:[A]}).ok);
 test("missing verified move",()=>!previewMove(game,op,{...ctx,verifiedMove:null}).ok);
 test("empty registers",()=>lifeErrors(games,creations,repo).length===0);
 test("valid creation",()=>lifeErrors(games,work,repo).length===0);
 test("invalid source repo",()=>{const n=JSON.parse(JSON.stringify(work));n.contributions["PART-X"].source_ref="https://github.com/example/work/issues/9#issuecomment-2";return lifeErrors(games,n,repo).includes("CONTRIBUTION_INVALID")});
 test("contribution without membership",()=>lifeErrors(games,{...work,memberships:{}},repo).includes("CONTRIBUTION_INVALID"));
 test("reused creation receipt",()=>{const n=JSON.parse(JSON.stringify(work));n.contributions["PART-X"].source_ref=ref(9,1);return lifeErrors(games,n,repo).includes("CREATION_REF_REUSED")});
 test("second active game",()=>lifeErrors({...games,games:{"JEU-A":game,"JEU-B":{...game,o_id:C,invitation_ref:ref(19,81),acceptance_ref:ref(19,82)}}},creations,repo).includes("MULTIPLE_ACTIVE_GAMES"));
 test("second open creation",()=>lifeErrors(games,{...work,works:{...work.works,"CREA-Y":{...work.works["CREA-X"],proposal_ref:ref(9,88)}}},repo).includes("MULTIPLE_OPEN_CREATIONS"));
 test("missing register",()=>lifeErrors(null,creations,repo).includes("LIFE_REGISTRY_STRUCTURE"));
 return {passed:cases.filter(x=>x.pass).length,total:cases.length,cases};
}
const report=lifeSelftest();
console.log(JSON.stringify(report,null,2));
if(report.passed!==report.total)process.exitCode=1;
