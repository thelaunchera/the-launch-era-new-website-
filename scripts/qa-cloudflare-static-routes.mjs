import { access } from "node:fs/promises";
import { resolve } from "node:path";

const roots=[resolve(process.cwd(),"dist"),resolve(process.cwd(),"dist/client"),resolve(process.cwd(),".output/public")];
const required=[
  "apps/self-love-gym-coaching/index.html",
  "apps/self-love-gym/index.html",
  "apps/self-love-gym-coaching/coach-desk.js",
  "apps/self-love-gym-coaching/coach-desk.css",
  "shared/slg-free-app-auth.js",
  "email-preferences/index.html",
  "eating/index.html",
  "command-center/vendor/supabase-js-v2.57.0.umd.js",
  "_routes.json",
];
for(const root of roots){
  for(const path of required){
    try{await access(resolve(root,path));}
    catch{throw new Error(`Cloudflare static route asset missing from ${root}: ${path}`);}
  }
  console.log(`Verified ${required.length} standalone app assets in ${root}`);
}
