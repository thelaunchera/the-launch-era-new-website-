import test from "node:test";
import assert from "node:assert/strict";
import {generateKeyPairSync,createHash} from "node:crypto";
import {createPrivateDrivePaidStickerHandler} from "./private-drive-paid-sticker.mjs";
import {createPrivateDriveReader} from "./private-drive-storage.mjs";

const token="T".repeat(43), otherToken="O".repeat(43), asset="test-sticker";
const bytes=Uint8Array.from([137,80,78,71,13,10,26,10,...Array(25).fill(1)]);
const record={key:"originals/catalog/test-sticker.png",driveFileId:"testDriveId",
  folderId:"privateFolderId",revisionId:"pinnedRevision",bytes:bytes.length,mime:"image/png",
  sha256:createHash("sha256").update(bytes).digest("hex")};
const {privateKey}=generateKeyPairSync("rsa",{modulusLength:2048,privateKeyEncoding:{type:"pkcs8",format:"pem"},
  publicKeyEncoding:{type:"spki",format:"pem"}});
const origin="https://thelaunchera.com";
const authSql="select public.pp_authorize_paid_r2_asset($1::text,$2::text) as r2_key";
const lookupSql="select public.pp_private_drive_sticker_source($1::text,$2::text,$3::text) as source";

function req({bearer=token,assetId=asset,method="GET",from=origin,url,preflight=false}={}){
  const headers=new Headers({Origin:from});
  if(bearer!==null)headers.set("Authorization","Bearer "+bearer);
  if(preflight){
    headers.set("Access-Control-Request-Method","GET");headers.set("Access-Control-Request-Headers","authorization");
  }
  return new Request(url??"https://downloads.thelaunchera.com/commerce/asset?asset="+assetId,{method,headers});
}

function fixture({enabled=true,authKey=record.key,source=record,failAuth=false,failLookup=false,
                   providerStatus=200,media=bytes,unexpectedRows=false}={}){
  const events=[];
  const query=async(sql,args)=>{
    if(sql===authSql){
      events.push("entitlement");
      if(failAuth)throw Error("private DB detail");
      return {rows:[{r2_key:args[0]===token&&args[1]===asset?authKey:null}]};
    }
    if(sql===lookupSql){
      events.push("mapping");
      assert.deepEqual(args,[token,asset,record.key]);
      if(failLookup)throw Error("private source");
      return {rows:unexpectedRows?[]:[{source}]};
    }
    throw Error("unexpected SQL");
  };
  const fetchImpl=async(url,options)=>{
    if(url==="https://oauth2.googleapis.com/token"){
      events.push("oauth");
      return Response.json({access_token:"fixture-token",token_type:"Bearer",expires_in:3600});
    }
    assert.ok(url.startsWith("https://www.googleapis.com/drive/v3/files/"));
    assert.equal(options.headers.Authorization,"Bearer fixture-token");
    if(url.includes("fields=")){
      events.push("metadata");
      return Response.json({id:record.driveFileId,mimeType:record.mime,size:String(record.bytes),
        parents:[record.folderId],headRevisionId:record.revisionId,trashed:false,capabilities:{canDownload:true}});
    }
    events.push("bytes");
    return providerStatus===200?new Response(media,{headers:{"Content-Type":"image/png"}}):new Response("private provider info",{status:providerStatus});
  };
  const readVerifiedDriveAsset=createPrivateDriveReader({serviceAccountEmail:"fixture@example.iam.gserviceaccount.com",
    privateKeyPem:privateKey,allowedFolderIds:[record.folderId],fetchImpl});
  return {run:createPrivateDrivePaidStickerHandler({enabled,query,readVerifiedDriveAsset}),events};
}
const assertUnavailable=async(response,status=503)=>{
  assert.equal(response.status,status);
  assert.equal(response.headers.get("Cache-Control"),"private, no-store");
  const body=await response.text();
  assert.ok(!body.includes(record.driveFileId)&&!body.includes("private provider")&&!body.includes("private DB")&&!body.includes("fixture-token"));
};

test("authorized mapped sticker invokes existing entitlement RPC then mapping, then actual synthetic Drive reader",async()=>{
  const f=fixture();
  const result=await f.run(req());
  assert.equal(result.status,200);
  assert.deepEqual(f.events,["entitlement","mapping","oauth","metadata","bytes"]);
  assert.deepEqual(new Uint8Array(await result.arrayBuffer()),bytes);
  assert.equal(result.headers.get("Cache-Control"),"private, no-store");
  assert.equal(result.headers.get("X-Content-Type-Options"),"nosniff");
  assert.equal(result.headers.get("Content-Disposition"),'attachment; filename="test-sticker.png"');
  assert.equal(result.headers.get("Access-Control-Allow-Origin"),origin);
  assert.equal(result.headers.get("Location"),null);
  assert.ok(!Array.from(result.headers.values()).join(" ").includes(record.driveFileId));
});

test("disabled, origin, malformed bearer, malformed asset and unexpected query never access storage",async()=>{
  for(const [opts,status] of [
    [{bearer:null},401],[{bearer:"short"},401],[{from:"https://foreign.example"},404],
    [{assetId:"../oops"},400],
    [{url:"https://downloads.thelaunchera.com/commerce/asset?asset=test-sticker&drive_id=another"},400],
    [{url:"https://downloads.thelaunchera.com/commerce/asset?asset=test-sticker&asset=test-sticker"},400],
    [{method:"POST"},405],
  ]){
    const f=fixture();await assertUnavailable(await f.run(req(opts)),status);assert.equal(f.events.length,0);
  }
  const disabled=fixture({enabled:false});await assertUnavailable(await disabled.run(req()));assert.deepEqual(disabled.events,[]);
  const safe=fixture();assert.equal(await safe.run(req({url:"https://downloads.thelaunchera.com/commerce/library"})),null);
  assert.equal((await safe.run(req({method:"OPTIONS",preflight:true}))).status,204);assert.deepEqual(safe.events,[]);
});

test("wrong buyer or unowned asset, unauthorized/malformed returned key, auth DB failure: no mapping or Drive",async()=>{
  for(const [opts,reqOpts,status] of [
    [{},{bearer:otherToken},404],
    [{},{assetId:"another-sticker"},404],
    [{authKey:null},{},404],
    [{authKey:"originals/catalog/../../private.png"},{},404],
    [{authKey:"https://drive.google.com/private"},{},404],
    [{failAuth:true},{},503],
  ]){
    const f=fixture(opts);await assertUnavailable(await f.run(req(reqOpts)),status);assert.deepEqual(f.events,["entitlement"]);
  }
});

test("missing, revoked or inconsistent registry receipt and lookup errors never reach Drive",async()=>{
  for(const opts of [{source:null},{source:{...record,key:"originals/catalog/another.png"}},
    {source:{...record,mime:"text/html"}},{source:{...record,sha256:"wrong"}},
    {source:{...record,driveFileId:"https://drive.google.com/file"}},
    {source:{...record,untrusted:true}},{unexpectedRows:true},{failLookup:true}]){
    const f=fixture(opts);await assertUnavailable(await f.run(req()));assert.deepEqual(f.events,["entitlement","mapping"]);
  }
});

test("Drive failure or changed bytes stays unavailable instead of fallback to unverified copy",async()=>{
  for(const opts of [{providerStatus:403},{providerStatus:404},{providerStatus:429},{providerStatus:500},
    {media:new Uint8Array(bytes.length)}]){
    const f=fixture(opts);await assertUnavailable(await f.run(req()));
    assert.deepEqual(f.events,["entitlement","mapping","oauth","metadata","bytes"]);
  }
});
