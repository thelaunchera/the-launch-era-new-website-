// Staging-only session adapter. No production wiring.
export function createSessionAdapter({authBase, origin, fetcher=fetch}) {
 const base=new URL(authBase);
 if(base.protocol!=="https:" || base.username || base.password || base.search || base.hash) throw new Error("Invalid auth endpoint");
 return {
 async validate(request) {
  if(request.headers.get("Origin")!==origin) return null;
  const cookie=request.headers.get("Cookie");
  if(!cookie) return null;
  const response=await fetcher(new URL(base.pathname.replace(/\/$/,"")+"/get-session",base),{headers:{Cookie:cookie,Origin:origin},redirect:"error",cache:"no-store"});
  if(!response.ok) return null;
  const data=await response.json();
  const id=data?.user?.id;
  if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id||"") || data?.session?.userId!==id || !(Date.parse(data.session.expiresAt)>Date.now())) return null;
  return Object.freeze({userId:id});
 }
 };
}
export function ownsResource(session, resource) {
 return !!session && !!resource && session.userId===resource.ownerId;
}
