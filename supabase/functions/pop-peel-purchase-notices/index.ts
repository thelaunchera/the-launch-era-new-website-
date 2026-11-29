// Public, read-only, anonymous purchase categories. Never returns order IDs, names, emails or exact timestamps.
const headers={"Access-Control-Allow-Origin":"https://thelaunchera.com","Access-Control-Allow-Methods":"GET, OPTIONS","Access-Control-Allow-Headers":"content-type, apikey, authorization","Content-Type":"application/json","Cache-Control":"public, max-age=60"};
const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers});
Deno.serve(async(req)=>{
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers});
 if(req.method!=="GET")return reply({error:"Method not allowed"},405);
 try{
  const base=Deno.env.get("SUPABASE_URL"),key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if(!base||!key)return reply({events:[]},503);
  const read=async(table:string,params:Record<string,string>)=>{
   const u=new URL("/rest/v1/"+table,base);for(const [k,v] of Object.entries(params))u.searchParams.set(k,v);
   const response=await fetch(u,{headers:{apikey:key,Authorization:"Bearer "+key},signal:AbortSignal.timeout(5000)});
   if(!response.ok)throw new Error("Read unavailable");return await response.json();
  };
  const cutoff=new Date(Date.now()-7*86400000).toISOString();
  const attempts=await read("shop_checkout_attempts",{select:"order_id,payment_confirmed_at",payment_confirmed_at:"gte."+cutoff,access_revoked_at:"is.null",order:"payment_confirmed_at.desc",limit:"20"});
  const ids=[...new Set(attempts.map((a:any)=>a.order_id).filter((id:unknown)=>typeof id==="string"&&/^[0-9a-f-]{36}$/i.test(id)))];
  if(!ids.length)return reply({events:[]});
  const where="in.("+ids.join(",")+")";
  const [orders,cards,planners,assets,items,packs]=await Promise.all([
   read("orders",{select:"id",id:where,is_test:"eq.false",status:"in.(paid,fulfilled)",total_cents:"gt.0"}),
   read("shop_order_cards",{select:"order_id",order_id:where}),
   read("shop_order_planners",{select:"order_id",order_id:where}),
   read("shop_order_assets",{select:"order_id",order_id:where}),
   read("order_items",{select:"order_id,product_name",order_id:where}),
   read("shop_packs",{select:"slug,name_en,name_es",published:"eq.true",limit:"200"})
  ]);
  const paid=new Set(orders.map((o:any)=>o.id)),seen=new Set(),events=[];
  for(const a of attempts){
   if(!paid.has(a.order_id)||seen.has(a.order_id))continue;seen.add(a.order_id);
   const has=(rows:any[])=>rows.some(x=>x.order_id===a.order_id);
   const pack=items.some((i:any)=>i.order_id===a.order_id&&packs.some((p:any)=>[p.slug,p.name_en,p.name_es].includes(i.product_name)));
   const kinds=[...(pack?["pack"]:has(assets)?["sticker"]:[]),...(has(cards)?["card"]:[]),...(has(planners)?["planner"]:[])];
   const age=Date.now()-Date.parse(a.payment_confirmed_at);if(!Number.isFinite(age)||age<0||age>7*86400000)continue;
   const when=age<5*60000?"just_now":age<86400000?"last_24h":"last_7d";
   for(const kind of kinds)events.push({kind,when});
  }
  return reply({events:events.slice(0,12)});
 }catch{return reply({events:[]},503);}
});