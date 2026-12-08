// Isolated Preview entrypoint for the existing pop-peel-downloads Worker.
// Preview deployment is triggered by the repository's connected Cloudflare Workers Builds integration (QA branch only).
// Do not use this entrypoint for the production custom-domain deployment.
import downloadsWorker from "./worker.mjs";
import {studioAdminD1Api} from "./studio-d1-api.mjs";
export default {
  fetch(request,env,ctx){
    if(new URL(request.url).pathname.startsWith("/studio/api/v1/"))
      return studioAdminD1Api(request,env);
    return downloadsWorker.fetch(request,env,ctx);
  },
  scheduled(...args){return downloadsWorker.scheduled?.(...args);}
};
