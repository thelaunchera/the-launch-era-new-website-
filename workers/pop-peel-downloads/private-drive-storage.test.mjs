import test from "node:test";
import assert from "node:assert/strict";
import {generateKeyPairSync, createHash, createVerify} from "node:crypto";
import {createPrivateDriveReader, PrivateDriveUnavailable} from "./private-drive-storage.mjs";

const {privateKey,publicKey}=generateKeyPairSync("rsa",{modulusLength:2048,
  privateKeyEncoding:{type:"pkcs8",format:"pem"},publicKeyEncoding:{type:"spki",format:"pem"}});
const sample=Uint8Array.from([137,80,78,71,13,10,26,10,...Array(24).fill(0),1]);
const hash=data=>createHash("sha256").update(data).digest("hex");
const record=Object.freeze({key:"originals/catalog/test.png",driveFileId:"fixtureDriveFile",
  folderId:"fixtureFolder",revisionId:"immutableRevision",bytes:sample.length,mime:"image/png",sha256:hash(sample)});
const meta={id:record.driveFileId,mimeType:record.mime,size:String(record.bytes),
  parents:[record.folderId],trashed:false,headRevisionId:record.revisionId,capabilities:{canDownload:true}};
const email="private-reader@test-project.iam.gserviceaccount.com";

function mock({metadata=meta,data=sample,oauthStatus=200,metadataStatus=200,mediaStatus=200,
  contentType=record.mime,mediaHeaders={},oauthPayload,changedRedirect=false,allowedFolderIds=[record.folderId],
  privateKeyPem=privateKey}={}) {
  const calls=[];
  let clock=1700000000000;
  const fetchImpl=async(url,options)=>{
    calls.push({url,options});
    if(url==="https://oauth2.googleapis.com/token"){
      if(oauthStatus!==200)return new Response("sensitive upstream detail",{status:oauthStatus});
      return Response.json(oauthPayload??{token_type:"Bearer",access_token:"test-fixture-token",expires_in:3600});
    }
    const u=new URL(url);
    assert.equal(u.origin,"https://www.googleapis.com");
    assert.equal(u.pathname,"/drive/v3/files/"+record.driveFileId);
    if(u.searchParams.has("fields"))return metadataStatus===200?Response.json(metadata):new Response("private provider detail",{status:metadataStatus});
    if(changedRedirect)return new Response(null,{status:302,headers:{Location:"https://example.invalid"}});
    if(mediaStatus!==200)return new Response("private provider detail",{status:mediaStatus});
    return new Response(data,{headers:{"Content-Type":contentType,...mediaHeaders}});
  };
  const read=createPrivateDriveReader({serviceAccountEmail:email,privateKeyPem,allowedFolderIds,fetchImpl,now:()=>clock});
  return {read,calls,advance:ms=>{clock+=ms;}};
}
function rejected(promise){
  return assert.rejects(promise,error=>error instanceof PrivateDriveUnavailable && error.message==="Private storage unavailable");
}

test("valid verified blob: restricted OAuth JWT, fixed endpoint, private reads only, reusable token",async()=>{
  const f=mock();
  assert.deepEqual(await f.read(record),sample);
  assert.deepEqual(await f.read(record),sample);
  const token=f.calls[0];
  assert.equal(token.options.method,"POST");
  assert.equal(token.options.redirect,"error");
  assert.equal(token.options.body.get("grant_type"),"urn:ietf:params:oauth:grant-type:jwt-bearer");
  const [head,claim,signature]=token.options.body.get("assertion").split(".");
  assert.deepEqual(JSON.parse(Buffer.from(head,"base64url")),{alg:"RS256",typ:"JWT"});
  const jwt=JSON.parse(Buffer.from(claim,"base64url"));
  assert.equal(jwt.iss,email);
  assert.equal(jwt.scope,"https://www.googleapis.com/auth/drive.readonly");
  assert.equal(jwt.aud,"https://oauth2.googleapis.com/token");
  assert.equal(jwt.exp-jwt.iat,300);
  assert.equal(jwt.sub,undefined);
  assert.equal(createVerify("RSA-SHA256").update(head+"."+claim).verify(publicKey,Buffer.from(signature,"base64url")),true);
  assert.equal(f.calls.filter(x=>x.url===token.url).length,1);
  for(const {url,options} of f.calls.slice(1)){
    assert.ok(url.startsWith("https://www.googleapis.com/drive/v3/files/"));
    assert.equal(options.method,"GET");
    assert.equal(options.redirect,"error");
    assert.equal(options.headers.Authorization,"Bearer test-fixture-token");
    assert.equal(options.headers["Cache-Control"],"no-store");
    assert.ok(!url.includes("test-fixture-token"));
  }
  f.advance(3600000);
  assert.deepEqual(await f.read(record),sample);
  assert.equal(f.calls.filter(x=>x.url===token.url).length,2);
});

test("invalid mapping does not call any provider",async()=>{
  const f=mock();
  for(const corrupt of [
    {...record,driveFileId:"https://drive.google.com/evil"},
    {...record,driveFileId:"x/../../x"},
    {...record,folderId:"notAnApprovedFolder"},
    {...record,revisionId:null},
    {...record,key:"../private"},
    {...record,sha256:"missing"},
    {...record,bytes:21*1024*1024},
    {...record,mime:"text/html"},
    undefined]) await rejected(f.read(corrupt));
  assert.equal(f.calls.length,0);
});

test("wrong folder, revision, file identity, exact metadata or download grant fail before media request",async()=>{
  for(const metadata of [
    {...meta,parents:["differentFolder"]},
    {...meta,parents:[record.folderId,"another"]},
    {...meta,id:"otherFile"},
    {...meta,headRevisionId:"changedRevision"},
    {...meta,size:String(record.bytes+1)},
    {...meta,mimeType:"image/jpeg"},
    {...meta,trashed:true},
    {...meta,capabilities:{canDownload:false}},
    {...meta,capabilities:undefined}]) {
    const f=mock({metadata});
    await rejected(f.read(record));
    assert.equal(f.calls.length,2);
    assert.ok(!f.calls.some(x=>x.url.includes("alt=media")));
  }
});

test("rejects same-length altered bytes, bad magic, truncation, oversized streams, or MIME mismatch",async()=>{
  const altered=sample.slice(); altered[12]=7;
  const badMagic=sample.slice(); badMagic[0]=0;
  for(const [options,mapping] of [
    [{data:altered},record], [{data:badMagic},{...record,sha256:hash(badMagic)}],
    [{data:sample.slice(0,16)},record],
    [{data:new Uint8Array(record.bytes+100)},record],
    [{data:sample,contentType:"image/jpeg"},record],
    [{data:sample,mediaHeaders:{"Content-Length":String(record.bytes+1)}},record],
  ]) await rejected(mock(options).read(mapping));
});

test("no redirect, retry, or upstream error detail on provider rejection",async()=>{
  for(const status of [401,403,404,429,500,503]){
    const f=mock({mediaStatus:status});
    await rejected(f.read(record));assert.equal(f.calls.length,3);
  }
  const redirect=mock({changedRedirect:true});
  await rejected(redirect.read(record));assert.equal(redirect.calls.length,3);
  const metadataError=mock({metadataStatus:403});
  await rejected(metadataError.read(record));assert.equal(metadataError.calls.length,2);
  const oauthError=mock({oauthStatus:403});
  await rejected(oauthError.read(record));assert.equal(oauthError.calls.length,1);
  const malformed=mock({oauthPayload:{access_token:"fake!",token_type:"Bearer",expires_in:3600}});
  await rejected(malformed.read(record));assert.equal(malformed.calls.length,1);
});

test("credential and folder configuration fail closed",async()=>{
  assert.throws(()=>createPrivateDriveReader({serviceAccountEmail:"bad@example.com",privateKeyPem:privateKey,allowedFolderIds:[record.folderId]}),PrivateDriveUnavailable);
  assert.throws(()=>mock({allowedFolderIds:[]}),PrivateDriveUnavailable);
  const f=mock({privateKeyPem:"invalid key"});
  await rejected(f.read(record));assert.equal(f.calls.length,0);
});
