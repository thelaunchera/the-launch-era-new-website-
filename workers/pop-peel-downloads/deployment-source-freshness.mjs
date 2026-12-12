// Compare the deployed source, not unrelated frontend commits. Fail closed on missing Git evidence.
import {spawnSync} from "node:child_process";
export const releaseInputs=Object.freeze([
 "workers/pop-peel-downloads",
 ".github/workflows/pp-production-neon-secret-check.yml",
 "scripts/qa-pp-public-preview-live.mjs",
 "scripts/qa-pp-planner-engine-dormant-live.mjs",
 "scripts/qa-pp-email-visuals-live.mjs",
 "public/pop-and-peel/assets/pop-peel-hero.png",
 "public/pop-and-peel/assets/pp-creative-freebie-canva-en.jpg",
 "public/pop-and-peel/assets/pp-creative-freebie-canva-es.jpg",
 "public/pop-and-peel/assets/pp-creative-freebie-notion-en.jpg",
 "public/pop-and-peel/assets/pp-creative-freebie-notion-es.jpg",
 "public/pop-and-peel/assets/pp-freebie-90s-cartoon-stickers.png",
 "public/pop-and-peel/cards/assets/papers/paper-envelope-ivory-scene.webp",
 "public/pop-and-peel/planners/mini/index.html"
]);
export function certifyCurrentWorkerSource({expected=process.env.GITHUB_SHA,run=spawnSync}={}){
 const sha=/^[0-9a-f]{40}$/;
 function git(args,cwd){const r=run("git",args,{cwd,encoding:"utf8",timeout:30000});if(r.status!==0)throw Error("Git evidence unavailable");return String(r.stdout||"").trim();}
 try{
  const root=git(["rev-parse","--show-toplevel"]);
  if(!sha.test(expected||"")||git(["rev-parse","HEAD"],root)!==expected)return false;
  // Fetch the actual latest main into FETCH_HEAD; shallow checkout is sufficient for tree comparison.
  git(["fetch","--no-tags","--depth=1","origin","refs/heads/main"],root);
  const latest=git(["rev-parse","FETCH_HEAD"],root);
  if(!sha.test(latest))return false;
  for(const path of releaseInputs){
   const checked=git(["rev-parse",expected+":"+path],root),current=git(["rev-parse",latest+":"+path],root);
   if(!sha.test(checked)||checked!==current)return false;
  }
  // Do not authorize a result if main advanced again while collecting its tree identities.
  const remote=git(["ls-remote","origin","refs/heads/main"],root).split(/\s/)[0];
  return remote===latest;
 }catch{return false;}
}
