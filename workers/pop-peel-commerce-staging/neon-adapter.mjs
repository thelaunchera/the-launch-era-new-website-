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
    async persist({order_id,stripe_session_id}) {
      if (!/^cs_test_/.test(stripe_session_id)) throw Error("Staging only");
      // One atomic statement, with both records locked and matching.
      const result = await query(`with eligible as (
        select o.id from public.orders o join public.shop_checkout_attempts a on a.order_id=o.id
        where o.id=$1::uuid and o.is_test is true
        and (o.stripe_checkout_session_id is null or o.stripe_checkout_session_id=$2)
        and (a.stripe_session_id is null or a.stripe_session_id=$2)
        for update of o,a
      ), updated as (
        update public.orders o set stripe_checkout_session_id=$2 from eligible e where o.id=e.id returning o.id
      )
      update public.shop_checkout_attempts a set stripe_session_id=$2 from updated u where a.order_id=u.id returning a.order_id`,[order_id,stripe_session_id]);
      return result.rows.length === 1;
    }
  };
}
