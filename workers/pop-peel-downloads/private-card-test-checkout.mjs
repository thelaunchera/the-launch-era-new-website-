// Private one-use card QA capability; never a public discount.
const codePattern=/^CARDTEST100-[A-F0-9]{16}$/;
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const obj=x=>x&&typeof x==="object"&&!Array.isArray(x);
const empty=x=>Array.isArray(x)&&x.length===0;
export const isCardTestAttempt=x=>typeof x==="string"&&x.toUpperCase().startsWith("CARDTEST100");
function validCart(s){
 return obj(s)&&empty(s.singles)&&empty(s.packs)&&empty(s.planners)&&empty(s.games)&&Array.isArray(s.cards)&&s.cards.length===1&&
 obj(s.cards[0])&&s.cards[0].format==="animated"&&uuid.test(s.cards[0].key||"")&&uuid.test(s.cards[0].extras_ref||"")&&Number.isSafeInteger(s.expected_total)&&s.expected_total>=89&&s.expected_total<=100000;
}
const read=(r,k)=>{const v=r.rows?.length===1?r.rows[0][k]:null;return typeof v==="string"?JSON.parse(v):v;};
export async function cardTestQuote(s,query){
 if(!validCart(s)||!codePattern.test(s.code||"")||Object.keys(s).some(k=>!["code","singles","packs","planners","games","cards","expected_total"].includes(k)))return {valid:false};
 try{
  const q=read(await query("select public.pp_card_test_quote($1::text,$2::jsonb,$3::integer) as quote",[s.code,JSON.stringify(s.cards),s.expected_total]),"quote");
  if(q?.valid!==true||q.code!=="CARDTEST100"||q.total_cents!==0||q.discount_cents!==s.expected_total)return {valid:false};
  return {valid:true,code:"CARDTEST100",total_cents:0,discount_cents:s.expected_total,amount:100};
 }catch{return {valid:false}}
}
export async function cardTestRedeem(s,{query,send,finish,sendGift}){
 const unavailable=(status=409)=>({status,body:{error:"free_card_unavailable"}});
 if(!validCart(s)||!codePattern.test(s.promo_code||"")||!uuid.test(s.request_id||"")||typeof s.email!=="string"||s.email.length>254||!/^\S+@\S+\.\S+$/.test(s.email)||!["en","es"].includes(s.locale)||Object.keys(s).some(k=>!["request_id","promo_code","singles","packs","planners","games","cards","expected_total","email","locale","auto_gifts"].includes(k)))return unavailable(400);
 let order;
 const gifts=s.auto_gifts??[];
 if(!Array.isArray(gifts)||gifts.length>1||gifts.some(g=>!obj(g)||Object.keys(g).some(k=>!["card_key","email","confirm"].includes(k))||g.card_key!==s.cards[0].key||g.confirm!==true||typeof g.email!=="string"||g.email.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(g.email)))return unavailable(400);
 if(gifts.length&&typeof sendGift!=="function")return unavailable(503);
 try{const args=[s.request_id,s.promo_code,JSON.stringify(s.cards),s.expected_total,s.email,s.locale];order=read(await query(gifts.length?"select public.pp_card_test_redeem_gift($1::uuid,$2::text,$3::jsonb,$4::integer,$5::text,$6::text,$7::jsonb) as result":"select public.pp_card_test_redeem($1::uuid,$2::text,$3::jsonb,$4::integer,$5::text,$6::text) as result",gifts.length?[...args,JSON.stringify(gifts)]:args),"result");}catch{return unavailable()}
 if(order?.status!=="ready"||!uuid.test(order.order_id||"")||!/^[A-Za-z0-9_-]{43}$/.test(order.token||"")||order.email!==s.email.trim().toLowerCase()||order.locale!==s.locale)return unavailable(503);
 let emailSent=order.email_status==="sent";
 if(order.send===true){
  try{const message=await send(order);if(!await finish({order_id:order.order_id,message_id:message}))throw Error("receipt not committed");emailSent=true}
  catch{try{await query("select public.pp_card_test_delivery_failed($1::uuid) as result",[order.order_id])}catch{}}
 }
 let giftStatus=gifts.length?(order.gift_status||"review"):"not_requested";
 if(order.gift){try{giftStatus=await sendGift(order.gift)}catch{giftStatus="review"}}
 return {status:200,body:{status:"ready",order_id:order.order_id,total_cents:0,email_sent:emailSent,email_status:emailSent?"sent":"pending",...(gifts.length?{gift_status:giftStatus}:{}),url:"https://thelaunchera.com/pop-and-peel/download/?lang="+order.locale+"#"+order.token}};
}
