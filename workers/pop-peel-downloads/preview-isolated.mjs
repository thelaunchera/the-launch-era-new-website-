// Validate the isolated D1 Preview config. Deployment is owned by the existing
// Cloudflare Workers Builds branch Preview; never call the Wrangler Preview API
// from this workflow because its token intentionally lacks deployment scope.
import {readFileSync,existsSync} from "node:fs";
import {fileURLToPath} from "node:url";
import {dirname,join} from "node:path";
import {spawnSync} from "node:child_process";
const dir=dirname(fileURLToPath(import.meta.url));
const config=join(dir,"wrangler.preview.json");
const entry=join(dir,"studio-d1-entry.mjs");
const pkg=JSON.parse(readFileSync(join(dir,"node_modules/wrangler/package.json"),"utf8"));
const cfg=JSON.parse(readFileSync(config,"utf8"));
const expected={name:"pop-peel-downloads",main:"studio-d1-entry.mjs",compatibility_date:"2026-11-30",compatibility_flags:["nodejs_compat"],workers_dev:false,preview_urls:true,previews:{r2_buckets:[],d1_databases:[{binding:"STUDIO_DB",database_name:"pp-studio",database_id:"122690ab-c5c1-4c2e-8838-2898979ccbc5"}],vars:{PP_NEON_TARGET:"preproduction",PP_STUDIO_D1_PREVIEW_ENABLED:"true"}}};
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
if(cfg.name!==expected.name||cfg.main!==expected.main||cfg.compatibility_date!==expected.compatibility_date||cfg.workers_dev!==false||cfg.preview_urls!==true||!same(cfg.compatibility_flags,expected.compatibility_flags)||!same(cfg.previews,expected.previews))
  throw Error("Unexpected D1 preview binding; release blocked");
if(pkg.version!=="4.135.0"||!existsSync(entry))throw Error("Wrong Wrangler version or missing D1 entry");
if(process.argv.slice(2).length!==1||process.argv[2]!=="--check")throw Error("Validation-only command requires --check; deploy via Workers Builds");
console.log("Preview config validated: existing pp-studio D1 binding, no R2/production routes; Wrangler "+pkg.version);
const qa=spawnSync(process.execPath,["--test","studio-d1-api.test.mjs","studio-d1-import.test.mjs","test.mjs"],{cwd:dir,stdio:"inherit"});
if(qa.error||qa.status!==0)throw Error("Administrative and Worker Preview QA failed");
console.log("Worker Preview validation passed. Cloudflare Workers Builds owns branch deployment; no Wrangler deployment API call was made.");

// Preview deployment is performed by the Cloudflare Builds preview command; this validator remains read-only.

// Trigger branch Preview after owner saved isolated wrangler.preview.json deploy command.
