import "./lib/error-capture";

import { consumeLastCapturedError } from "./lib/error-capture";
import { renderErrorPage } from "./lib/error-page";

type ServerEntry = {
  fetch: (request: Request, env: unknown, ctx: unknown) => Promise<Response> | Response;
};

let serverEntryPromise: Promise<ServerEntry> | undefined;

async function getServerEntry(): Promise<ServerEntry> {
  if (!serverEntryPromise) {
    serverEntryPromise = import("@tanstack/react-start/server-entry").then(
      (m) => (m.default ?? m) as ServerEntry,
    );
  }
  return serverEntryPromise;
}

// h3 swallows in-handler throws into a normal 500 Response with body
// {"unhandled":true,"message":"HTTPError"} — try/catch alone never fires for those.
async function normalizeCatastrophicSsrResponse(response: Response): Promise<Response> {
  if (response.status < 500) return response;
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) return response;

  const body = await response.clone().text();
  if (!isH3SwallowedErrorBody(body)) return response;

  console.error(consumeLastCapturedError() ?? new Error(`h3 swallowed SSR error: ${body}`));
  return new Response(renderErrorPage(), {
    status: 500,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

function isH3SwallowedErrorBody(body: string): boolean {
  try {
    const payload = JSON.parse(body) as { unhandled?: unknown; message?: unknown };
    return payload.unhandled === true && payload.message === "HTTPError";
  } catch {
    return false;
  }
}


const previewOrigin = "https://qa-pp-d1-inventory-20261208-the-launch-era-new-website.thelaunchera.workers.dev";
const neonBase = "https://ep-lucky-haze-be1p3uwe.neonauth.c-9.us-east-2.aws.neon.tech/neondb/auth";
async function previewAuth(request: Request): Promise<Response | undefined> {
  const url = new URL(request.url);
  const prefix = "/api/pp-preview-auth";
  if (!url.pathname.startsWith(prefix + "/")) return;
  const fail = (status: number, code: string) => Response.json({code}, {status, headers:{"Cache-Control":"no-store"}});
  if (url.origin !== previewOrigin) return fail(404,"NOT_FOUND");
  const path = url.pathname.slice(prefix.length);
  const methods: Record<string,string> = {"/email-otp/send-verification-otp":"POST","/sign-in/email-otp":"POST","/get-session":"GET","/sign-out":"POST"};
  if (!Object.hasOwn(methods,path) || methods[path] !== request.method || url.search) return fail(405,"METHOD_NOT_ALLOWED");
  if (request.method === "POST" && request.headers.get("Origin") !== previewOrigin) return fail(403,"ORIGIN_REJECTED");
  const headers = new Headers({"Accept":"application/json","Origin":previewOrigin});
  const cookie = request.headers.get("Cookie") || "";
  const sessionCookies = cookie.split(";").map(v=>v.trim()).filter(v=>/^(?:__Secure-)?(?:better-auth|neon-auth)\.[A-Za-z0-9_.-]+=/.test(v));
  if(sessionCookies.length) headers.set("Cookie",sessionCookies.join("; "));
  let body: string | undefined;
  if(request.method==="POST"){
    if(!request.headers.get("Content-Type")?.startsWith("application/json")) return fail(415,"INVALID_CONTENT_TYPE");
    body=await request.text();
    if(body.length>4096)return fail(413,"BODY_TOO_LARGE");
    headers.set("Content-Type","application/json");
  }
  try {
    const upstream=await fetch(neonBase+path,{method:request.method,headers,body,redirect:"manual",signal:AbortSignal.timeout(10000)});
    if(upstream.status>=300&&upstream.status<400)return fail(502,"UPSTREAM_REDIRECT");
    const out=new Headers({"Cache-Control":"no-store","Content-Type":"application/json","X-Content-Type-Options":"nosniff"});
    const jwt=upstream.headers.get("set-auth-jwt");if(jwt)out.set("set-auth-jwt",jwt);
    for(const raw of upstream.headers.getSetCookie()){
      if(!/^(?:__Secure-)?(?:better-auth|neon-auth)\.[A-Za-z0-9_.-]+=/.test(raw))continue;
      const clean=raw.split(";").filter((v,i)=>i===0||!/^\s*(domain|path|samesite|secure|httponly)\s*(=|$)/i.test(v)).join(";");
      out.append("Set-Cookie",clean+"; Path=/api/pp-preview-auth; Secure; HttpOnly; SameSite=Lax");
    }
    return new Response(upstream.body,{status:upstream.status,headers:out});
  }catch{return fail(502,"NEON_AUTH_UNAVAILABLE");}
}


// Exact-host, same-origin administrative relay. The existing D1 Worker remains
// the authority for JWT signature, claims and Neon administrative permission.
async function previewStudio(request: Request): Promise<Response | undefined> {
  const url = new URL(request.url);
  const prefix = "/api/pp-preview-studio/";
  if (!url.pathname.startsWith(prefix)) return;
  const fail = (status: number, error: string) => Response.json({error}, {status, headers:{"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
  if (url.origin !== previewOrigin) return fail(404,"not_found");
  const route = url.pathname.slice(prefix.length);
  const read = new Set(["settings","setting","summaries","integration-snapshots","email-templates","creative-resources","game-catalog","drafts","daily","capacity","import-status"]);
  const write = new Set(["settings","creative-resources","drafts"]);
  if (!(request.method === "GET" && read.has(route) || request.method === "POST" && write.has(route))) return fail(405,"preview_route_denied");
  const origin = request.headers.get("Origin");
  if ((origin && origin !== previewOrigin) || (request.method === "POST" && origin !== previewOrigin)) return fail(403,"cors_denied");
  const token = request.headers.get("Authorization") || "";
  if (token.length > 8200 || !/^Bearer [-_A-Za-z0-9]+\.[-_A-Za-z0-9]+\.[-_A-Za-z0-9]+$/.test(token)) return fail(403,"admin_authorization_required");
  const headers = new Headers({Authorization:token,Accept:"application/json",Origin:previewOrigin});
  let body: string | undefined;
  if (request.method === "POST") {
    if (!request.headers.get("Content-Type")?.startsWith("application/json")) return fail(415,"invalid_content_type");
    const length = Number(request.headers.get("Content-Length") || 0);
    if (length > 131072) return fail(413,"body_too_large");
    body = await request.text();
    if (new TextEncoder().encode(body).length > 131072) return fail(413,"body_too_large");
    headers.set("Content-Type","application/json");
  }
  try {
    const target = new URL("https://qa-pp-d1-inventory-20261208-pop-peel-downloads.thelaunchera.workers.dev/studio/api/v1/" + route);
    target.search = url.search;
    const upstream = await fetch(target, {method:request.method,headers,body,redirect:"manual",signal:AbortSignal.timeout(12000)});
    if (upstream.status >= 300 && upstream.status < 400) return fail(502,"studio_preview_redirect");
    if (!upstream.headers.get("Content-Type")?.includes("application/json")) return fail(502,"studio_preview_upstream");
    return new Response(upstream.body,{status:upstream.status,headers:{"Content-Type":"application/json","Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
  } catch { return fail(502,"studio_preview_connectivity"); }
}

export default {
  async fetch(request: Request, env: unknown, ctx: unknown) {
    try {
      const studioResponse = await previewStudio(request);
      if (studioResponse) return studioResponse;
      const authResponse = await previewAuth(request);
      if (authResponse) return authResponse;
      const handler = await getServerEntry();
      const response = await handler.fetch(request, env, ctx);
      return await normalizeCatastrophicSsrResponse(response);
    } catch (error) {
      console.error(error);
      return new Response(renderErrorPage(), {
        status: 500,
        headers: { "content-type": "text/html; charset=utf-8" },
      });
    }
  },
};