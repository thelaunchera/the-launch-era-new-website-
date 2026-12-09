import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { spawnSync } from "node:child_process";
import { validatePopPeelNeonUrl } from "./neon.mjs";

const dir = dirname(fileURLToPath(import.meta.url));
const config = join(dir, "wrangler.preview.json");
const entry = join(dir, "worker.mjs");
const pkg = JSON.parse(readFileSync(join(dir, "node_modules/wrangler/package.json"), "utf8"));
const cfg = JSON.parse(readFileSync(config, "utf8"));
const expected = {name:"pop-peel-downloads",main:"worker.mjs",compatibility_date:"2026-11-30",compatibility_flags:["nodejs_compat"],workers_dev:true,preview_urls:true,previews:{r2_buckets:[],vars:{PP_NEON_TARGET:"preproduction",PP_NEON_READINESS_ENABLED:"true",PP_COMMERCE_MODE:"TEST",PP_DATABASE_IS_STAGING:"true",PP_STAGING_WEBHOOK:"true"}}};
if (JSON.stringify({...cfg, workers_dev:true}) !== JSON.stringify(expected) || typeof cfg.workers_dev !== "boolean") throw new Error("Unexpected preview configuration; deployment blocked");
if (pkg.version !== "4.135.0" || !existsSync(entry)) throw new Error("Wrong Wrangler version or missing Worker entry");
const bin = join(dir, "node_modules/wrangler", typeof pkg.bin === "string" ? pkg.bin : pkg.bin.wrangler);
const check = process.argv.includes("--check");
if (process.argv.slice(2).some(a => a !== "--check")) throw new Error("Unexpected argument");
// Build secrets and runtime bindings are distinct. Never serialize a database URL
// into Wrangler vars, command arguments, source, or build logs.
if (!check) {
  const credential = process.env.PP_NEON_DATABASE_URL;
  if (credential !== undefined) {
    try { validatePopPeelNeonUrl(credential, "preproduction"); }
    catch (error) {
      const code = typeof error?.configCode === "string" && /^config_[a-z_]+$/.test(error.configCode) ? error.configCode : "configuration_error";
      throw new Error("Preview build credential rejected: " + code);
    }
    console.log("Preview build credential format validated; runtime binding still requires authenticated readiness.");
  } else {
    console.log("Preview build credential not supplied; using Cloudflare-managed runtime binding only.");
  }
}
console.log("Preview only: " + config + "; entry: " + entry + "; Wrangler: " + pkg.version);
const args = [bin, "preview", "--config", config];
if (check) args.push("--help");
const result = spawnSync(process.execPath, args, {cwd:dir,stdio:"inherit"});
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;

// Trigger a fresh Workers Build after the Preview command configuration change.
// Rebuild after updating the individual Preview command.

// Rebuild isolated Preview after owner refreshed existing Neon binding (2026-12-09).

// Rebuild after owner enabled Preview URLs (2026-12-09).
