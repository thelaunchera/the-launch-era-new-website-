// Extracted from PR #1006; environment-specific issuer pinning, no D1 dependency.
import {createPopPeelNeonQuery} from "./neon.mjs";
const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const defaultFetch=(...args)=>fetch(...args);
const ISSUERS={production:"https://ep-mute-hall-be5h4hlz.neonauth.c-9.us-east-2.aws.neon.tech",preproduction:"https://ep-lucky-haze-be1p3uwe.neonauth.c-9.us-east-2.aws.neon.tech"};
export function studioAuthConfig(env){
 const PP_AUTH_ISSUER=ISSUERS[env?.PP_NEON_TARGET];
 const issuer=env?.PP_NEON_AUTH_ISSUER, audience=env?.PP_NEON_AUTH_AUDIENCE, jwks=env?.PP_NEON_AUTH_JWKS_URL;
 if(!PP_AUTH_ISSUER||issuer!==PP_AUTH_ISSUER||typeof audience!=="string"||!audience.trim()||audience.length>512||typeof jwks!=="string")throw Error("admin_auth_configuration");
 let u;try{u=new URL(jwks);}catch{throw Error("admin_auth_configuration");}
 if(u.origin!==PP_AUTH_ISSUER||u.username||u.password||u.search||u.hash||!/^\/neondb\/auth\/(?:\.well-known\/jwks\.json|jwks)$/.test(u.pathname))throw Error("admin_auth_configuration");
 return {issuer,audience,jwks};
}
const decodeJwtPart=s=>Uint8Array.from(atob(s.replace(/-/g,"+").replace(/_/g,"/").padEnd(Math.ceil(s.length/4)*4,"=")),c=>c.charCodeAt(0));
export async function authenticatedAdmin(request,http=defaultFetch,env,queryFactory=createPopPeelNeonQuery) {
 const token=request.headers.get("Authorization")?.match(/^Bearer ([-_A-Za-z0-9]+\.[-_A-Za-z0-9]+\.[-_A-Za-z0-9]+)$/)?.[1];
 if(!token||token.length>8192||!ISSUERS[env?.PP_NEON_TARGET])return false;
 let header,payload,parts;
 try {parts=token.split(".");header=JSON.parse(new TextDecoder().decode(decodeJwtPart(parts[0])));payload=JSON.parse(new TextDecoder().decode(decodeJwtPart(parts[1])));}catch{return false;}
 const {issuer,audience,jwks}=studioAuthConfig(env);
 const now=Math.floor(Date.now()/1000);
 if(header.alg!=="EdDSA"||typeof header.kid!=="string"||payload.iss!==issuer||!(payload.aud===audience||Array.isArray(payload.aud)&&payload.aud.includes(audience))||!UUID.test(payload.sub||"")||!Number.isFinite(payload.exp)||!Number.isFinite(payload.iat)||payload.exp<=now||payload.iat>now+5||now-payload.iat>960||(payload.nbf!==undefined&&(!Number.isFinite(payload.nbf)||payload.nbf>now+5)))return false;
 let res;try{res=await http(new Request(jwks,{redirect:"manual"}));}catch{throw Error("admin_auth_connectivity");}
 if(!res.ok)throw Error("admin_auth_jwks");
 let keys;try{keys=(await res.json()).keys;}catch{throw Error("admin_auth_jwks");}
 if(!Array.isArray(keys)||!keys.some(k=>k?.kty==="OKP"&&k.crv==="Ed25519"&&typeof k.kid==="string"))throw Error("admin_auth_jwks");
 const matches=Array.isArray(keys)?keys.filter(k=>k.kid===header.kid&&k.kty==="OKP"&&k.crv==="Ed25519"):[];
 if(matches.length!==1)return false;
 try {const key=await crypto.subtle.importKey("jwk",matches[0],{name:"Ed25519"},false,["verify"]);if(!await crypto.subtle.verify("Ed25519",key,decodeJwtPart(parts[2]),new TextEncoder().encode(parts[0]+"."+parts[1])))return false;}catch{return false;}
 let query;try{query=queryFactory(env);}catch{throw Error("admin_neon_configuration");}
 let result;try{result=await query("SELECT public.pp_studio_neon_admin_allowed($1::uuid) AS allowed",[payload.sub]);}catch{throw Error("admin_neon_query");}
 return result.rows?.length===1&&result.rows[0].allowed===true;
}

