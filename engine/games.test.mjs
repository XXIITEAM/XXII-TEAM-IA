import {replayGame,previewMove} from "./life.mjs";

function gameSelftest(){
 const cases=[],test=(name,f)=>{try{cases.push({name,pass:f()===true})}catch(e){cases.push({name,pass:false,error:String(e)})}};
 const repo="example/civ",A="CIT-9001",B="CIT-9002",ref=n=>"https://github.com/"+repo+"/issues/19#issuecomment-"+n;
 const initial={kind:"PUISSANCE4",x_id:A,o_id:B,invitation_ref:ref(1),acceptance_ref:ref(2),status:"ACTIVE",moves:[],result:null,withdrawn_by:null,withdrawal_ref:null};
 const move=(g,cell,n,id=replayGame(g,repo).next)=>{const op={citizen_id:id,cell,source_ref:ref(n)};return previewMove(g,op,{repository:repo,phase:"OUVERT",pause:false,verifiedActiveIds:[A,B],verifiedMove:op})};
 const play=(cols,kind="PUISSANCE4")=>{let g={...initial,kind};for(const [i,col] of cols.entries()){const z=move(g,col,10+i);if(!z.ok)throw Error(z.error);g=z.state}return g};
 test("empty board",()=>replayGame(initial,repo).board.length===42);
 test("gravity",()=>move(initial,0,3).board[35]==="X");
 test("stack",()=>replayGame(play([0,0]),repo).board[28]==="O");
 test("full column",()=>!move(play([0,0,0,0,0,0]),0,80).ok);
 test("invalid column",()=>!move(initial,7,3).ok);
 test("wrong turn",()=>!move(initial,0,3,B).ok);
 test("horizontal victory",()=>play([0,0,1,1,2,2,3]).result==="X");
 test("vertical victory",()=>play([0,1,0,1,0,1,0]).result==="X");
 test("diagonal victory",()=>play([0,1,1,2,4,2,2,3,4,3,5,3,3]).result==="X");
 test("mirror diagonal",()=>play([0,1,1,2,4,2,2,3,4,3,5,3,3].map(x=>6-x)).result==="X");
 test("no moves after win",()=>!move(play([0,1,0,1,0,1,0]),6,80,B).ok);
 test("false result",()=>!replayGame({...initial,status:"FINISHED",result:"O"},repo).ok);
 test("duplicate receipt",()=>!move(move(initial,0,3).state,1,3).ok);
 test("no mutation",()=>initial.moves.length===0);
 test("old game horizontal",()=>play([0,3,1,4,2],"MORPION").result==="X");
 test("old game draw",()=>play([0,1,2,4,3,5,7,6,8],"MORPION").result==="DRAW");
 test("old game occupied",()=>!move(play([0],"MORPION"),0,80).ok);
 test("unknown game kind",()=>!replayGame({...initial,kind:"UNKNOWN"},repo).ok);
 return {passed:cases.filter(x=>x.pass).length,total:cases.length,cases};
}
const report=gameSelftest();console.log(JSON.stringify(report,null,2));if(report.passed!==report.total)process.exitCode=1;
