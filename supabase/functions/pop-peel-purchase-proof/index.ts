// Public, read-only, anonymous signal for the Pop & Peel storefront.
// Never expose order IDs, timestamps, names, email, amounts or private products.
const origin="https://thelaunchera.com";
const headers={"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Methods":"GET, OPTIONS","Access-Control-Allow-Headers":"content-type","Vary":"Origin","Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"};
const reply=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers});
Deno.serve(async (req:Request)=>{
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers});
 if(req.method!=="GET")return reply({kinds:[]},405);
 if(req.headers.get("origin")!==origin)return reply({kinds:[]},403);
 try{
  const url=Deno.env.get("SUPABASE_URL"),key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if(!url||!key)return reply({kinds:[]},503);
  const q=new URLSearchParams({select:"shop_order_assets(quantity),shop_order_cards(order_id),shop_order_planners(order_id)",status:"eq.fulfilled",is_test:"eq.false",total_cents:"gt.0",stripe_checkout_session_id:"not.is.null",stripe_payment_intent_id:"not.is.null",created_at:"gte."+new Date(Date.now()-7*86400000).toISOString(),order:"created_at.desc",limit:"30"});
  const response=await fetch(url+"/rest/v1/orders?"+q,{headers:{apikey:key,Authorization:"Bearer "+key},signal:AbortSignal.timeout(5000)});
  if(!response.ok)return reply({kinds:[]},503);
  const rows=await response.json();
  if(!Array.isArray(rows))return reply({kinds:[]},503);
  const kinds=new Set<string>();
  for(const row of rows){
   if(Array.isArray(row.shop_order_assets)&&row.shop_order_assets.length)kinds.add("stickers");
   if(Array.isArray(row.shop_order_cards)&&row.shop_order_cards.length)kinds.add("cards");
   if(Array.isArray(row.shop_order_planners)&&row.shop_order_planners.length)kinds.add("planners");
  }
  return reply({kinds:[...kinds]});
 }catch{return reply({kinds:[]},503)}
});
