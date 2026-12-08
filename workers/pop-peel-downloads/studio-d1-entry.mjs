// Dedicated QA-only Worker. Never proxy download, R2, checkout or production routes.
// Workers Builds preview trigger: 2026-12-08 isolated D1 QA refresh.
import {studioAdminD1Api} from "./studio-d1-api.mjs";
export default {
  fetch(request,env){
    const url=new URL(request.url);
    if(url.pathname.startsWith("/studio/api/v1/")) return studioAdminD1Api(request,env);
    return new Response("Not found",{status:404,headers:{"Cache-Control":"no-store"}});
  }
};
