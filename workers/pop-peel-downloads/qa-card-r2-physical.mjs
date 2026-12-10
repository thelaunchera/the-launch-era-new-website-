// Retired external R2 REST probe. Card Club uses the existing Worker ASSETS binding.
// Keep this compatibility entry point local-only, and fail closed for old remote invocations.
import {spawnSync} from "node:child_process";
if(process.argv.includes("--remote")){
 console.error("External R2 QA retired. Use existing authenticated Studio Worker after authorized release.");
 process.exitCode=1;
}else{
 const result=spawnSync(process.execPath,["--test","studio-card-draft-upload.test.mjs"],{stdio:"inherit"});
 process.exitCode=result.status===0?0:1;
}
