import {GiftDiagnostic} from './business-surprise-diagnostics.mjs';
export const issuer='https://ep-mute-hall-be5h4hlz.neonauth.c-9.us-east-2.aws.neon.tech';
export const authBase=issuer+'/neondb/auth';
export const jwksUrl=authBase+'/.well-known/jwks.json';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const decode=s=>{if(!/^[A-Za-z0-9_-]+$/.test(s))throw Error('invalid');return Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(s.length/4)*4,'=')),c=>c.charCodeAt(0))};
const parse=s=>JSON.parse(new TextDecoder().decode(decode(s)));
let cache;
async function getKeys(fetcher,refresh=false){
 const now=Date.now();
 if(fetcher===fetch&&!refresh&&cache&&cache.until>now)return cache.keys;
 const signal=AbortSignal.timeout(15000);
 let url=jwksUrl;
 try{
  for(let hop=0;hop<=2;hop++){
   const res=await fetcher(url,{method:'GET',headers:{Accept:'application/json'},redirect:'manual',signal});
   if([301,302,303,307,308].includes(res.status)){
    const next=new URL(res.headers.get('location')||'',url);
    if(next.origin!==issuer||!next.pathname.startsWith(authBase.slice(issuer.length)+'/')||next.username||next.password||next.search||next.hash||next.href===url||hop===2)throw Error('redirect');
    url=next.href;continue;
   }
   if(!res.ok)throw Error('jwks');
   const data=await res.json();
   if(!Array.isArray(data.keys)||!data.keys.length||data.keys.length>50)throw Error('keys');
   if(fetcher===fetch)cache={keys:data.keys,until:now+300000};
   return data.keys;
  }
 }catch{throw new GiftDiagnostic('AUTH_UNAVAILABLE')}
 throw new GiftDiagnostic('AUTH_UNAVAILABLE');
}
export async function verifyGiftJwt(request,fetcher=fetch){
 const match=/^Bearer ([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/.exec(request.headers.get('Authorization')||'');
 if(!match||match[1].length>8192)return null;
 let h,p,sig,parts;try{parts=match[1].split('.');h=parse(parts[0]);p=parse(parts[1]);sig=decode(parts[2])}catch{return null}
 const now=Date.now()/1000;
 if(h?.alg!=='EdDSA'||typeof h.kid!=='string'||!h.kid||h.kid.length>256||h.crit!==undefined||p?.iss!==issuer||!(p.aud===issuer||Array.isArray(p.aud)&&p.aud.includes(issuer))||!uuid.test(p.sub||'')||!Number.isFinite(p.iat)||!Number.isFinite(p.exp)||p.iat>now+5||p.iat<now-965||p.exp<=now-5||p.exp<=p.iat||(p.nbf!==undefined&&(!Number.isFinite(p.nbf)||p.nbf>now+5))||sig.length!==64)return null;
 let keys=await getKeys(fetcher);
 let matches=keys.filter(k=>k.kid===h.kid&&k.kty==='OKP'&&k.crv==='Ed25519'&&(!k.alg||k.alg==='EdDSA')&&(!k.use||k.use==='sig'));
 if(!matches.length&&fetcher===fetch){keys=await getKeys(fetcher,true);matches=keys.filter(k=>k.kid===h.kid&&k.kty==='OKP'&&k.crv==='Ed25519'&&(!k.alg||k.alg==='EdDSA')&&(!k.use||k.use==='sig'))}
 if(matches.length!==1)return null;
 let valid;try{const key=await crypto.subtle.importKey('jwk',matches[0],{name:'Ed25519'},false,['verify']);valid=await crypto.subtle.verify('Ed25519',key,sig,new TextEncoder().encode(parts[0]+'.'+parts[1]))}catch{throw new GiftDiagnostic('AUTH_UNAVAILABLE')}
 return valid?{subject:p.sub}:null;
}
