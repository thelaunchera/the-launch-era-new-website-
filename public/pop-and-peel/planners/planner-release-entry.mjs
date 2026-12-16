// Only the server can select the purchased release. No fallback on transport or authorization failure.
export async function selectPlannerRelease({edition,purchase,fetcher=fetch,origin=location.origin}){
 if(!['everyday','wellness','creative','money'].includes(edition)||!(/^[A-Za-z0-9_-]{43}$/).test(purchase))throw Error('invalid');
 const response=await fetcher('https://downloads.thelaunchera.com/commerce/planner-engine/route',{method:'POST',headers:{Authorization:'Bearer '+purchase,'Content-Type':'application/json'},body:JSON.stringify({edition}),credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer'});
 if(!response.ok)throw Error(response.status===404?'denied':'unavailable');
 const data=await response.json();
 if(data?.status==='legacy'&&Object.keys(data).length===1)return null;
 if(data?.status==='engine'&&data.version==='2027.1'&&Object.keys(data).length===2)return new URL('/pop-and-peel/planners/engine/'+edition+'-review/?buyer=2027.1'+(edition==='everyday'?'&layout=dashboard':'')+'#purchase='+purchase,origin).href;
 throw Error('unavailable');
}
