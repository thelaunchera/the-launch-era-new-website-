const endpoint='https://downloads.thelaunchera.com/commerce/planner-engine/session';
const editions=new Set(['everyday','wellness','creative','money']);
const version='2027.1';
const tokenPattern=/^[A-Za-z0-9_-]{43}$/;
const exact=(value,keys)=>value!==null&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).length===keys.length&&keys.every(key=>Object.hasOwn(value,key));

export async function openPlannerDeviceSession({edition,purchaseProof='',fetcher=fetch}={}){
 if(!editions.has(edition)||purchaseProof&&!tokenPattern.test(purchaseProof))throw new TypeError('Invalid planner session request');
 const headers={'Content-Type':'application/json'};
 if(purchaseProof)headers.Authorization='Bearer '+purchaseProof;
 let response;
 try{response=await fetcher(endpoint,{method:'POST',headers,body:JSON.stringify({edition,version}),credentials:'include',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer'})}
 catch{const error=Error('Planner session unavailable');error.code='planner_session_temporary';throw error}
 if(!response.ok){const error=Error('Planner session unavailable');error.code=[401,403,404].includes(response.status)?'planner_session_denied':'planner_session_temporary';throw error}
 let data;
 try{data=await response.json()}catch{data=null}
 if(!exact(data,['edition','version','access_token','expires_at'])||data.edition!==edition||data.version!==version||!tokenPattern.test(data.access_token)||typeof data.expires_at!=='string'){
  const error=Error('Planner session unavailable');error.code='planner_session_temporary';throw error;
 }
 return Object.freeze({accessToken:data.access_token,expiresAt:data.expires_at});
}

export async function revokePlannerDeviceSession({edition,fetcher=fetch}={}){
 if(!editions.has(edition))throw new TypeError('Invalid planner session request');
 const response=await fetcher(endpoint,{method:'DELETE',headers:{'Content-Type':'application/json'},body:JSON.stringify({edition,version}),credentials:'include',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer'});
 if(!response.ok&&response.status!==401)throw Error('Planner session unavailable');
}
