// Inject a server-side PostgreSQL query function; never expose credentials to clients.
// This adapter is not mounted on production routes.
export function createNeonAdapter(query) {
  return {
    async prepare(s) {
      if (!Number.isSafeInteger(s.expected_total) || s.expected_total < 89) throw Error("Invalid subtotal");
      const args = [s.request_id,s.singles ?? [],s.packs ?? [],JSON.stringify(s.cards ?? []),s.planners ?? [],s.expected_total];
      const wedding = s.wedding_bundle === true;
      const result = wedding
        ? await query("select public.shop_prepare_wedding_bundle_checkout($1::uuid,$2::text[],$3::text[],$4::jsonb,$5::text[],$6::integer,$7::text) as quote",[...args,s.promo_code ?? ""])
        : await query("select public.shop_prepare_mixed_checkout($1::uuid,$2::text[],$3::text[],$4::jsonb,$5::text[],$6::integer,$7::text[],$8::text) as quote",[...args,s.games ?? [],s.promo_code ?? ""]);
      return result.rows[0]?.quote;
    },
    async persist({order_id,request_id,stripe_session_id,total_cents,currency,live}) {
      if (live !== false || !/^cs_test_/.test(stripe_session_id)) throw Error("Staging only");
      const result = await query("select public.pp_bind_stripe_session($1::uuid,$2::uuid,$3::text,$4::integer,$5::text,$6::boolean) as bound",[order_id,request_id,stripe_session_id,total_cents,currency,live]);
      return result.rows[0]?.bound === true;
    }
  };
}
