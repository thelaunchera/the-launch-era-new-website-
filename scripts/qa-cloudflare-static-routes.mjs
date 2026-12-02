import { access } from "node:fs/promises";
import { resolve } from "node:path";
const roots=[resolve(process.cwd(),"dist"),resolve(process.cwd(),"dist/client")];
const required=["apps/self-love-gym/index.html","apps/self-love-gym/manifest.json","apps/self-love-gym/favicon.svg","shared/slg-free-app-auth.js","email-preferences/index.html","eating/index.html","command-center/vendor/supabase-js-v2.57.0.umd.js","_routes.json"];
for(const root of roots){
 for(const path of required){try{await access(resolve(root,path));}catch{throw new Error(`Cloudflare canonical static asset missing from ${root}: ${path}`);}}
 console.log(`Verified ${required.length} canonical Coach Desk and shared app assets in ${root}`);
}