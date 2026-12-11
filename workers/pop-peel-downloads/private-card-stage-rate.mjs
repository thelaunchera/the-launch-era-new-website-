// Cloudflare supplies CF-Connecting-IP. Retain only a fixed integer slot, not the IP or hash.
export async function cardStageRate(request,query){
 const ip=request.headers.get("CF-Connecting-IP")||"";
 if(!/^[0-9a-fA-F:.]{3,45}$/.test(ip))return "unavailable";
 try{
  const digest=new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(ip)));
  const slot=((digest[0]<<8)|digest[1])&1023;
  const result=await query("select public.pp_card_stage_rate_allow($1::integer) as allowed",[slot]);
  if(result.rows?.length!==1||typeof result.rows[0].allowed!=="boolean")return "unavailable";
  return result.rows[0].allowed?"allowed":"limited";
 }catch{return "unavailable";}
}
