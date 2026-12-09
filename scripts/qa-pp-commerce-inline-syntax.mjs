// Compile Pop & Peel storefront/library inline scripts without running any checkout or reading secrets.
import { readFileSync } from "node:fs";
import { Script } from "node:vm";
const files=["public/pop-and-peel/index.html","public/pop-and-peel/download/index.html"];
let count=0;
for(const file of files){
  const html=readFileSync(file,"utf8");
  const tag=/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi;
  let m;
  while((m=tag.exec(html))){
    const attrs=m[1],body=m[2];
    if(/\bsrc\s*=/.test(attrs)||!body.trim()||/\btype\s*=\s*["'](?:application\/ld\+json|module)["']/.test(attrs))continue;
    try{new Script(body,{filename:file});count++}
    catch(error){console.error("Invalid Pop & Peel inline script in "+file+": "+error.message);process.exitCode=1;}
  }
}
if(!count)throw Error("No storefront scripts were checked");
console.log("Compiled "+count+" Pop & Peel inline scripts");
