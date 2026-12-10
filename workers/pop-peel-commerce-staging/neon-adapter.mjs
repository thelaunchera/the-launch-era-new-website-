// Inject a server-side PostgreSQL query function. No database credentials reach browsers.
export function createNeonAdapter(query) {
  return {
    async catalogPage(table,limit=500,offset=0) {
      const r=await query("select public.pp_public_shop_catalog_page($1::text,$2::integer,$3::integer) as page",[table,limit,offset]);
      const v=r.rows[0]?.page;
      return typeof v==="string"?JSON.parse(v):v;
    },
    async privateLibrary(token) {
      if(typeof token!=="string"||!/^[A-Za-z0-9_-]{43}$/.test(token))return null;
      const r=await query("select public.pp_private_order_sticker_library($1::text) as library",[token]);
      const v=r.rows[0]?.library;
      return typeof v==="string"?JSON.parse(v):v;
    },
    async authorizeAsset(token,asset) {
      if(typeof token!=="string"||!/^[A-Za-z0-9_-]{43}$/.test(token)||
         typeof asset!=="string"||!/^[a-z0-9][a-z0-9_-]{0,159}$/.test(asset))return null;
      const r=await query("select public.pp_authorize_paid_r2_asset($1::text,$2::text) as r2_key",[token,asset]);
      return r.rows[0]?.r2_key||null;
    },
    async catalog() {
      const r=await query("select public.pp_public_checkout_catalog() as snapshot",[]);
      const v=r.rows[0]?.snapshot;
      return typeof v==="string"?JSON.parse(v):v;
    },
    async quotePromotion({code,singles=[],packs=[],expected_total}) {
      const r=await query("select public.pp_quote_checkout_promotion($1::text,$2::text[],$3::text[],$4::integer) as quote",[code,singles,packs,expected_total]);
      const v=r.rows[0]?.quote;
      return typeof v==="string"?JSON.parse(v):v;
    },
    async stageGifts({request_id,auto_gifts}) {
      const r=await query("select public.pp_stage_live_auto_gifts($1::uuid,$2::jsonb) as staged",[request_id,JSON.stringify(auto_gifts)]);
      return [true,"true","t"].includes(r.rows[0]?.staged);
    },
    async setContext({order_id,request_id,locale,marketing_consent,analytics_context}) {
      const r=await query("select public.pp_set_live_checkout_context($1::uuid,$2::uuid,$3::text,$4::boolean,$5::jsonb) as saved",[order_id,request_id,locale,marketing_consent,JSON.stringify(analytics_context||{})]);
      return [true,"true","t"].includes(r.rows[0]?.saved);
    },
    async prepare(s, {live=false}={}) {
      if (typeof live !== "boolean") throw Error("Invalid checkout mode");
      if (!Number.isSafeInteger(s.expected_total) || s.expected_total < 89 || s.expected_total > 100000) throw Error("Invalid subtotal");
      const args=[s.request_id,s.singles ?? [],s.packs ?? [],JSON.stringify(s.cards ?? []),s.planners ?? [],s.expected_total];
      const fn=live?"pp_prepare_live_checkout":"pp_prepare_test_checkout";
      const result=await query("select public."+fn+"($1::uuid,$2::text[],$3::text[],$4::jsonb,$5::text[],$6::integer,$7::text[],$8::text,$9::boolean) as quote",[...args,s.games??[],s.promo_code??"",s.wedding_bundle===true]);
      const v=result.rows[0]?.quote;return typeof v==="string"?JSON.parse(v):v;
    },
    async redeemFree(s) {
      const r=await query("select public.pp_free_checkout_redeem($1::uuid,$2::text[],$3::integer,$4::text,$5::text,$6::text) as result",
        [s.request_id,s.singles,s.expected_total,s.promo_code,s.email,s.locale]);
      const v=r.rows[0]?.result;return typeof v==="string"?JSON.parse(v):v;
    },
    async freeDeliveryFailed(order_id) {
      const r=await query("select public.pp_free_checkout_delivery_failed($1::uuid) as result",[order_id]);
      return [true,"true","t"].includes(r.rows[0]?.result);
    },
    async persist({order_id,request_id,stripe_session_id,total_cents,currency,live}) {
      if (typeof live!=="boolean" || !(live?/^cs_live_[A-Za-z0-9]+$/:/^cs_test_[A-Za-z0-9]+$/).test(stripe_session_id || "")) throw Error("Wrong Stripe mode");
      const result=await query("select public.pp_bind_stripe_session($1::uuid,$2::uuid,$3::text,$4::integer,$5::text,$6::boolean) as bound",[order_id,request_id,stripe_session_id,total_cents,currency,live]);
      return [true,"true","t"].includes(result.rows[0]?.bound);
    },
    async confirm({live,event_id,order_id,session_id,payment_intent,amount_total,currency,email}) {
      if(typeof live!=="boolean"||!(live?/^cs_live_[A-Za-z0-9]+$/:/^cs_test_[A-Za-z0-9]+$/).test(session_id||""))throw Error("Wrong Stripe confirmation mode");
      const fn=live?"pp_confirm_verified_live_checkout":"pp_confirm_verified_test_checkout";
      const r=await query("select public."+fn+"($1::text,$2::uuid,$3::text,$4::text,$5::integer,$6::text,$7::text) as result",[event_id,order_id,session_id,payment_intent,amount_total,currency,email]);
      const v=r.rows[0]?.result;return typeof v==="string"?JSON.parse(v):v;
    },
    async finish({order_id,message_id}) {
      const r=await query("select public.pp_finish_verified_live_delivery($1::uuid,$2::text) as finished",[order_id,message_id]);
      return [true,"true","t"].includes(r.rows[0]?.finished);
    }
  };
}
