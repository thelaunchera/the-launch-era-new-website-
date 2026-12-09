// Dedicated QA-only Worker. Never proxy download, R2, checkout or production routes.
// Workers Builds preview trigger: republish dedicated Neon Auth D1 entry after live 404.
import {studioAdminD1Api,studioAuthConfig} from "./studio-d1-api.mjs";
export default {
  async fetch(request,env){
    const url=new URL(request.url);
    if(env.PP_NEON_TARGET!=="preproduction"||env.PP_STUDIO_D1_PREVIEW_ENABLED!=="true"||!env.STUDIO_DB)return Response.json({error:"studio_d1_preview_disabled"},{status:503,headers:{"Cache-Control":"no-store"}});
    if(url.pathname==="/__pp_d1_binding_probe"&&request.method==="GET"){
      const bindings=Object.fromEntries(["PP_NEON_AUTH_ISSUER","PP_NEON_AUTH_AUDIENCE","PP_NEON_AUTH_JWKS_URL","PP_NEON_DATABASE_URL"].map(k=>[k,typeof env[k]==="string"&&env[k].length>0]));
      bindings.STUDIO_DB=!!env.STUDIO_DB;bindings.previewTarget=env.PP_NEON_TARGET==="preproduction";bindings.previewEnabled=env.PP_STUDIO_D1_PREVIEW_ENABLED==="true";bindings.noR2=!env.ASSETS;
      let configValid=false;try{studioAuthConfig(env);configValid=true;}catch{}
      const ready=configValid&&Object.values(bindings).every(Boolean);
      return Response.json({service:"pp-studio-preview-bindings",ready,bindings},{status:ready?200:503,headers:{"Cache-Control":"no-store"}});
    }
    if(url.pathname==="/__pp_d1_preview_version") return Response.json({service:"pop-peel-downloads-studio-d1-preview",revision:"pp-d1-preview-20261208-r6"},{headers:{"Cache-Control":"no-store","X-PP-D1-Preview-Revision":"pp-d1-preview-20261208-r6"}});
    if(url.pathname==="/__pp_d1_jwks_probe" && request.method==="GET" && env.PP_STUDIO_D1_PREVIEW_ENABLED==="true" && env.PP_NEON_TARGET==="preproduction"){
      let target;try{target=studioAuthConfig(env).jwks;}catch{return Response.json({error:"admin_auth_configuration"},{status:503,headers:{"Cache-Control":"no-store"}});}
      try {
        const upstream=await fetch(target,{redirect:"manual",signal:AbortSignal.timeout(10000),headers:{Accept:"application/json"}});
        const location=upstream.headers.get("location");
        let keyCount=null,ed25519Count=null;
        if(upstream.ok){const data=await upstream.json();if(Array.isArray(data.keys)){keyCount=data.keys.length;ed25519Count=data.keys.filter(k=>k.kty==="OKP"&&k.crv==="Ed25519").length;}}
        return Response.json({upstreamStatus:upstream.status,redirect:upstream.status>=300&&upstream.status<400,redirectOrigin:location?new URL(location,target).origin:null,keyCount,ed25519Count},{headers:{"Cache-Control":"no-store"}});
      }catch(e){return Response.json({error:"jwks_probe_failed",type:e?.name||"Error"},{status:502,headers:{"Cache-Control":"no-store"}});}
    }
    if(url.pathname.startsWith("/studio/api/v1/")) return studioAdminD1Api(request,env);
    return new Response("Not found",{status:404,headers:{"Cache-Control":"no-store"}});
  }
};
