import { access, readFile } from "node:fs/promises";
import { resolve } from "node:path";
import assert from "node:assert/strict";
import { runInNewContext } from "node:vm";
const roots=[resolve(process.cwd(),"dist"),resolve(process.cwd(),"dist/client"),resolve(process.cwd(),".output/public")];
const required=["pop-peel-studio/index.html","pop-peel-studio/sticker-r2-import.js","email-preferences/index.html","eating/index.html","command-center/vendor/supabase-js-v2.57.0.umd.js","_routes.json"];
for(const root of roots){
 for(const path of required){try{await access(resolve(root,path));}catch{throw new Error(`Cloudflare canonical static asset missing from ${root}: ${path}`);}}
 const routes = JSON.parse(await readFile(resolve(root,"_routes.json"),"utf8"));
 assert.ok(routes.exclude?.includes("/pop-peel-studio"), "Studio entry must not fall through to storefront SSR");
 assert.ok(routes.exclude?.includes("/pop-peel-studio/*"), "Studio assets must be served directly by Cloudflare Pages");
 const studio=await readFile(resolve(root,"pop-peel-studio/index.html"),"utf8");
 assert.ok(studio.includes("<title>Pop &amp; Peel | Private Studio</title>"),"Private Studio title, not storefront");
 assert.ok(studio.includes('id="loginform"'),"Private Studio login exists");
 for(const asset of ["sticker-r2-import.js","games-manager.js","creative-freebies.js","business-tools.js"]) await access(resolve(root,"pop-peel-studio",asset));
 let legacyRouteExists=true;
 try{await access(resolve(root,"apps/self-love-gym-coaching"));}catch{legacyRouteExists=false;}
 if(legacyRouteExists)throw new Error(`Retired Coach Desk route must not be published in ${root}.`);
 console.log(`Verified ${required.length} shared compatibility assets in ${root}`);
}
const sample="12345678-1234-1234-1234-123456789abc";
for(const root of roots){
 const html=await readFile(resolve(root,"email-preferences/index.html"),"utf8");
 assert.match(html, /name="referrer" content="no-referrer"/);
 const code=html.match(/<script>([\s\S]*?)<\/script>/)?.[1];
 assert.ok(code);
 for(const [search,expected] of [
  ["?token="+sample+"&next=https://example.invalid", "?token="+sample],
  ["?token=invalid", ""],
  ["?token="+sample+"&token="+sample, ""],
  ["?access_token=synthetic", ""],
  ["", ""]
 ]){
  let destination;const anchor={};
  runInNewContext(code,{URL,URLSearchParams,location:{search,hash:"#access_token=synthetic",replace:value=>{destination=value;}},document:{getElementById:()=>anchor}});
  assert.equal(destination,"https://gym.thelaunchera.com/email-preferences/"+expected);
  assert.equal(anchor.href,destination);
 }
}
console.log("Verified legacy Gym preference redirects with synthetic tokens only.");

for (const root of roots) {
 const html = await readFile(resolve(root,"eating/index.html"),"utf8");
 assert.match(html,/name="referrer" content="no-referrer"/);
 const code=html.match(/<script>([\s\S]*?)<\/script>/)?.[1];
 assert.ok(code);
 let destination;
 runInNewContext(code,{location:{search:"?source=legacy",hash:"#synthetic",replace:value=>{destination=value;}}});
 assert.equal(destination,"https://gym.thelaunchera.com/eating/?source=legacy#synthetic");
}
