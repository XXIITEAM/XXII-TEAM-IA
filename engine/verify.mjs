import {spawnSync} from "node:child_process";
import {fileURLToPath} from "node:url";
const suites=["selftest.mjs","life.test.mjs","world.test.mjs","social.test.mjs","games.test.mjs","census.test.mjs","production.test.mjs","governance.test.mjs","integrity.test.mjs"];
const results=[];for(const file of suites){const path=fileURLToPath(new URL(file,import.meta.url));const r=spawnSync(process.execPath,[path],{encoding:"utf8",timeout:30000,maxBuffer:1024*1024,windowsHide:true});try{const report=JSON.parse(r.stdout);results.push({suite:file,passed:report.passed,total:report.total,ok:r.status===0&&Number.isSafeInteger(report.total)&&report.total>0&&report.passed===report.total});}catch{results.push({suite:file,passed:0,total:0,ok:false,error:"suite unreadable or failed"});}}
console.log(JSON.stringify({passed:results.reduce((n,x)=>n+x.passed,0),total:results.reduce((n,x)=>n+x.total,0),suites:results,ok:results.every(x=>x.ok)},null,2));if(!results.every(x=>x.ok))process.exitCode=1;
