// Inject a server-side PostgreSQL query function. No database credentials reach browsers.
export function createNeonAdapter(query) {
  return {
    async prepare(s, {live=false}={}) {
      if (typeof live !== "boolean") throw Error("Invalid checkout mode");
      if (!Number.isSafeInteger(s.expected_total) || s.expected_total < 89 || s.expected_total > 100000) throw Error("Invalid subtotal");
      const args=[s.request_id,s.singles ?? [],s.packs ?? [],JSON.stringify(s.cards ?? []),s.planners ?? [],s.expected_total];
      const fn=live?"pp_prepare_live_checkout":"pp_prepare_test_checkout";
      const result=await query("select public."+fn+"($1::uuid,$2::text[],$3::text[],$4::jsonb,$5::text[],$6::integer,$7::text[],$8::text,$9::boolean) as quote",[...args,s.games??[],s.promo_code??"",s.wedding_bundle===true]);
      return result.rows[0]?.quote;
    },
    async persist({order_id,request_id,stripe_session_id,total_cents,currency,live}) {
      if (typeof live!=="boolean" || !(live?/^cs_live_[A-Za-z0-9]+$/:/^cs_test_[A-Za-z0-9]+$/).test(stripe_session_id || "")) throw Error("Wrong Stripe mode");
      const result=await query("select public.pp_bind_stripe_session($1::uuid,$2::uuid,$3::text,$4::integer,$5::text,$6::boolean) as bound",[order_id,request_id,stripe_session_id,total_cents,currency,live]);
      return result.rows[0]?.bound===true;
    },
    async confirm({event_id,order_id,session_id,payment_intent,amount_total,currency,email}) {
      const r=await query("select public.pp_confirm_verified_live_checkout($1::text,$2::uuid,$3::text,$4::text,$5::integer,$6::text,$7::text) as result",[event_id,order_id,session_id,payment_intent,amount_total,currency,email]);
      return r.rows[0]?.result;
    },
    async finish({order_id,message_id}) {
      const r=await query("select public.pp_finish_verified_live_delivery($1::uuid,$2::text) as finished",[order_id,message_id]);
      return r.rows[0]?.finished===true;
    }
  };
}
