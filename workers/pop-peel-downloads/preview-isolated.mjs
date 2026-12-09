// Validate or publish only the isolated D1 branch Preview from Workers Builds.
import {readFileSync,existsSync} from "node:fs";
import {fileURLToPath} from "node:url";
import {dirname,join} from "node:path";
import {spawnSync} from "node:child_process";
const dir=dirname(fileURLToPath(import.meta.url));
const config=join(dir,"wrangler.preview.json");
const entry=join(dir,"studio-d1-entry.mjs");
const pkg=JSON.parse(readFileSync(join(dir,"node_modules/wrangler/package.json"),"utf8"));
const cfg=JSON.parse(readFileSync(config,"utf8"));
const expected={name:"pop-peel-downloads",main:"studio-d1-entry.mjs",compatibility_date:"2026-11-30",compatibility_flags:["nodejs_compat"],workers_dev:false,preview_urls:true,previews:{r2_buckets:[],d1_databases:[{binding:"STUDIO_DB",database_name:"pp-studio",database_id:"122690ab-c5c1-4c2e-8838-2898979ccbc5"}],vars:{"PP_NEON_TARGET":"preproduction","PP_STUDIO_D1_PREVIEW_ENABLED":"true","PP_NEON_READINESS_ENABLED":"true","PP_NEON_AUTH_ISSUER":"https://ep-lucky-haze-be1p3uwe.neonauth.c-9.us-east-2.aws.neon.tech","PP_NEON_AUTH_AUDIENCE":"https://ep-lucky-haze-be1p3uwe.neonauth.c-9.us-east-2.aws.neon.tech","PP_NEON_AUTH_JWKS_URL":"https://ep-lucky-haze-be1p3uwe.neonauth.c-9.us-east-2.aws.neon.tech/neondb/auth/.well-known/jwks.json"}}};
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
if(cfg.name!==expected.name||cfg.main!==expected.main||cfg.compatibility_date!==expected.compatibility_date||cfg.workers_dev!==false||cfg.preview_urls!==true||!same(cfg.compatibility_flags,expected.compatibility_flags)||!same(cfg.previews,expected.previews))
  throw Error("Unexpected D1 preview binding; release blocked");
if(pkg.version!=="4.135.0"||!existsSync(entry))throw Error("Wrong Wrangler version or missing D1 entry");
const args=process.argv.slice(2);
const checkOnly=args.length===1&&args[0]==="--check";
if(!checkOnly&&(args.length!==0||process.env.WORKERS_CI!=="1"||process.env.WORKERS_CI_BRANCH!=="qa/pp-d1-inventory-20261208"||!process.env.WORKERS_CI_BUILD_UUID||process.env.GITHUB_ACTIONS==="true"))throw Error("Preview publication allowed only in the exact Cloudflare Workers Builds QA branch");
if(!checkOnly&&(cfg.routes||cfg.route||cfg.triggers||cfg.r2_buckets||cfg.d1_databases||cfg.vars))throw Error("Unexpected top-level runtime bindings or routes; publication blocked");
console.log("Preview config validated: existing pp-studio D1 binding, no R2/production routes; Wrangler "+pkg.version);
const qa=spawnSync(process.execPath,["--test","studio-d1-api.test.mjs","studio-d1-import.test.mjs","test.mjs"],{cwd:dir,stdio:"inherit"});
if(qa.error||qa.status!==0)throw Error("Administrative and Worker Preview QA failed");
if(checkOnly){console.log("Worker Preview validation passed; no deployment API call made.");}else{
  console.log("Publishing existing isolated branch Preview through Workers Builds");
  const publish=spawnSync(process.execPath,[join(dir,"node_modules/wrangler/bin/wrangler.js"),"preview","--config",config],{cwd:dir,stdio:"inherit"});
  if(publish.error||publish.status!==0)throw Error("Isolated branch Preview publication failed");
}
