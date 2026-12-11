import test from "node:test";
import assert from "node:assert/strict";
import {certifyCurrentWorkerSource,releaseInputs} from "./deployment-source-freshness.mjs";
const a="a".repeat(40),b="b".repeat(40),tree="c".repeat(40);
function mock({change,fail,head=a,remote=b}={}){
 const calls=[];
 const run=(cmd,args,options)=>{calls.push(args);assert.equal(cmd,"git");let stdout="";
 if(args[0]==="rev-parse"&&args[1]==="--show-toplevel")stdout="/repo";
 else if(args[0]==="rev-parse"&&args[1]==="HEAD")stdout=head;
 else if(args[0]==="fetch"){if(fail)return {status:1};}
 else if(args[0]==="rev-parse"&&args[1]==="FETCH_HEAD")stdout=b;
 else if(args[0]==="rev-parse"){const [commit,path]=args[1].split(":");assert(releaseInputs.includes(path));stdout=commit===b&&path===change?"d".repeat(40):tree;}
 else if(args[0]==="ls-remote")stdout=remote+"\trefs/heads/main";
 else throw Error("Unexpected Git operation");
 return {status:0,stdout};
 };
 return {run,calls};
}
test("frontend-only main advance allows identical Worker release inputs",()=>{const m=mock();assert.equal(certifyCurrentWorkerSource({expected:a,run:m.run}),true);assert.equal(m.calls.filter(x=>x[0]==="fetch").length,1);});
test("all Worker, release config and live QA changes block stale deploy",()=>{for(const path of releaseInputs){const m=mock({change:path});assert.equal(certifyCurrentWorkerSource({expected:a,run:m.run}),false);}});
test("fetch failure, mismatched checkout and concurrent further advance fail closed",()=>{for(const opts of [{fail:true},{head:b},{remote:"e".repeat(40)}])assert.equal(certifyCurrentWorkerSource({expected:a,run:mock(opts).run}),false);});
