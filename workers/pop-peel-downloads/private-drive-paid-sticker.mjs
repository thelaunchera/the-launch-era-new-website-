// Draft delivery-only integration for existing paid sticker entitlements.
// Not mounted by worker.mjs or commerce-routes.mjs. The existing checkout and
// delivery readiness gates remain unchanged until a separate reviewed release.
import { createNeonAdapter } from "../pop-peel-commerce-staging/neon-adapter.mjs";

const ORIGINS = new Set(["https://thelaunchera.com","https://www.thelaunchera.com"]);
const TOKEN = /^[A-Za-z0-9_-]{43}$/;
const ASSET = /^[a-z0-9][a-z0-9_-]{0,159}$/;
const KEY = /^(?:originals\/catalog\/[a-z0-9][a-z0-9_./-]{0,200}|originals\/recovered-lab\/[a-f0-9]{64})\.png$/;
const ID = /^[A-Za-z0-9_-]{6,200}$/;
const SHA = /^[a-f0-9]{64}$/;
const MAX = 20*1024*1024;
const SOURCE_FIELDS = ["bytes","driveFileId","folderId","key","mime","revisionId","sha256"].sort();

function validateSource(source,key){
  if(!source||typeof source!=="object"||Array.isArray(source)||
     Object.keys(source).sort().join(",")!==SOURCE_FIELDS.join(",")||
     source.key!==key||source.mime!=="image/png"||!SHA.test(source.sha256||"")||
     !Number.isSafeInteger(source.bytes)||source.bytes<33||source.bytes>MAX||
     ![source.driveFileId,source.folderId,source.revisionId].every(id=>typeof id==="string"&&ID.test(id))) return null;
  return source;
}

/**
 * Future internal mount for GET /commerce/asset only. Caller constructs
 * query from createPopPeelNeonQuery(env) and readVerifiedDriveAsset from
 * createPrivateDriveReader(...); neither can come from a browser request.
 * This factory is disabled by default; never mount until the owner fixture,
 * credentials, authoritative mapping, and existing release checks pass.
 */
export function createPrivateDrivePaidStickerHandler({
  enabled=false, query, readVerifiedDriveAsset,
}={}){
  const storeReady=enabled===true&&typeof query==="function"&&typeof readVerifiedDriveAsset==="function";
  const adapter=storeReady?createNeonAdapter(query):null;
  return async function privateDrivePaidSticker(request){
    const url=new URL(request.url);
    if(url.pathname!=="/commerce/asset")return null;
    const headers=new Headers({
      "Cache-Control":"private, no-store","Vary":"Origin","X-Content-Type-Options":"nosniff",
      "Referrer-Policy":"no-referrer","Content-Security-Policy":"default-src 'none'; sandbox; frame-ancestors 'none'",
    });
    const fail=(error,status)=>Response.json({error},{status,headers});
    const origin=request.headers.get("Origin");
    if(!ORIGINS.has(origin))return fail("not_found",404);
    headers.set("Access-Control-Allow-Origin",origin);
    headers.set("Access-Control-Allow-Methods","GET, OPTIONS");
    headers.set("Access-Control-Allow-Headers","Authorization");
    headers.set("Access-Control-Expose-Headers","Content-Type, Content-Length, Content-Disposition");
    if(!storeReady)return fail("delivery_unavailable",503);
    if(request.method==="OPTIONS"){
      if(request.headers.get("Access-Control-Request-Method")!=="GET"||
        !(request.headers.get("Access-Control-Request-Headers")||"").split(",").every(x=>!x.trim()||x.trim().toLowerCase()==="authorization"))return fail("not_found",404);
      return new Response(null,{status:204,headers});
    }
    if(request.method!=="GET")return fail("method_not_allowed",405);
    const token=request.headers.get("Authorization")?.match(/^Bearer ([A-Za-z0-9_-]{43})$/)?.[1];
    if(!token||!TOKEN.test(token))return fail("authorization_required",401);
    const asset=url.searchParams.get("asset");
    if(!asset||!ASSET.test(asset)||[...url.searchParams].length!==1)return fail("invalid_asset",400);
    try{
      // Existing buyer authorization is unchanged. No mapping or Drive calls
      // occur before the bearer is validated against this specific asset.
      const key=await adapter.authorizeAsset(token,asset);
      if(typeof key!=="string"||!KEY.test(key)||key.includes(".."))return fail("not_found",404);
      // The proposed narrowly granted SQL RPC rechecks the same buyer
      // entitlement and returns only a verified map joined to the immutable ledger.
      const result=await query("select public.pp_private_drive_sticker_source($1::text,$2::text,$3::text) as source",[token,asset,key]);
      if(result.rows?.length!==1)return fail("delivery_unavailable",503);
      const raw=result.rows[0].source;
      const source=validateSource(typeof raw==="string"?JSON.parse(raw):raw,key);
      if(!source)return fail("delivery_unavailable",503);
      const bytes=await readVerifiedDriveAsset(source);
      if(!(bytes instanceof Uint8Array)||bytes.byteLength!==source.bytes)return fail("delivery_unavailable",503);
      headers.set("Content-Type","image/png");
      headers.set("Content-Length",String(bytes.byteLength));
      headers.set("Content-Disposition",'attachment; filename="'+(key.split("/").pop()||"sticker.png").replace(/[^a-zA-Z0-9._-]/g,"_")+'"');
      return new Response(bytes,{status:200,headers});
    }catch{return fail("delivery_unavailable",503);}
  };
}
