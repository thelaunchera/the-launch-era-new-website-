import {createPopPeelNeonQuery} from "./neon.mjs";
import {acknowledgePublicContact} from "./public-contact-ack.mjs";
const origin="https://thelaunchera.com";
export async function handlePublicContact(request,env,{queryFactory=createPopPeelNeonQuery}={}){
 const headers={"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Headers":"Content-Type","Access-Control-Allow-Methods":"POST, OPTIONS","Cache-Control":"no-store","Vary":"Origin","X-Content-Type-Options":"nosniff"};
 const out=(data,status=200)=>Response.json(data,{status,headers});
 if(new URL(request.url).pathname!=="/contact")return null;
 if(request.headers.get("Origin")!==origin)return out({ok:false},403);
 if(request.method==="OPTIONS")return new Response(null,{status:204,headers});
 if(request.method!=="POST")return out({ok:false},405);
 if(env.PP_NEON_TARGET!=="production")return out({ok:false},503);
 if(request.headers.get("Content-Type")?.split(";")[0]!=="application/json"||!request.body)return out({ok:false},415);
 try{
 const reader=request.body.getReader();let size=0;const chunks=[];
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>16000){await reader.cancel();return out({ok:false},413)}chunks.push(value)}}finally{reader.releaseLock()}
 const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length}
 let d;try{d=JSON.parse(new TextDecoder().decode(bytes))}catch{return out({ok:false},400)}
 if(!d||typeof d!=="object"||Array.isArray(d)||Object.keys(d).some(k=>!["name","email","topic","message","reference","lang","website"].includes(k)))return out({ok:false},400);
 const str=v=>typeof v==="string"?v.trim():"";
 if(str(d.website))return out({ok:true});
 const name=str(d.name),email=str(d.email).toLowerCase(),topic=str(d.topic),message=str(d.message),reference=str(d.reference),lang=d.lang==="es"?"es":"en";
 if(name.length<2||name.length>100||email.length>254||! /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||!["general","order","download","license","custom","other"].includes(topic)||message.length<10||message.length>3000||reference.length>100)return out({ok:false,error:"invalid"},400);
 const q=queryFactory(env),res=await q("SELECT public.pp_inquiry_public_register($1::text,$2::text,$3::text,$4::text,$5::text,$6::text) AS data",[name,email,topic,message,reference,lang]);
 const data=res.rows?.[0]?.data;
 if(data?.ok===true){const accepted=data.new_id?await acknowledgePublicContact(data.new_id,q,env):false;return out({ok:true,email_queued:accepted},201);}
 if(data?.error==="rate_limit")return out({ok:false,error:"rate_limit"},429);
 if(data?.error==="invalid")return out({ok:false,error:"invalid"},400);
 return out({ok:false},503);
 }catch{return out({ok:false},503)}
}
