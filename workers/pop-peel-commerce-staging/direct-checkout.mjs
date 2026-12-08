// Isolated direct-commerce adapter. No production route or credentials.
export function createDirectCheckout({prepare, persist, stripeFetch = fetch, secret, origin, enabled = false, live = false}) {
  return async function checkout(selection) {
    if (!enabled || typeof live !== "boolean" || !(live ? /^sk_live_/ : /^sk_test_/).test(secret || "")) throw Error("Checkout disabled");
    if (!selection || !/^[0-9a-f-]{36}$/i.test(selection.request_id || "")) throw Error("Invalid request");
    const quote = await prepare(selection, {live});
    // Neon is authoritative; Studio price changes are reflected by its quote RPC.
    const order = quote && {order_id:quote.order_id,total_cents:quote.total,currency:"usd"};
    if (!order || !/^[0-9a-f-]{36}$/i.test(order.order_id || "") || !Number.isSafeInteger(order.total_cents) || order.total_cents < 1 || order.currency !== "usd") throw Error("Invalid server quote");
    if (!Number.isSafeInteger(selection.expected_final_total) || selection.expected_final_total !== order.total_cents) throw Error("Price changed");
    const base = new URL(origin);
    if (base.protocol !== "https:" || base.username || base.password) throw Error("Invalid origin");
    const form = new URLSearchParams({
      mode:"payment", success_url:base.origin+"/pop-and-peel/thank-you/", cancel_url:base.origin+"/pop-and-peel/",
      client_reference_id:order.order_id, "metadata[store]":"pop-peel", "metadata[order_id]":order.order_id,
      "line_items[0][price_data][currency]":"usd", "line_items[0][price_data][unit_amount]":String(order.total_cents),
      "line_items[0][price_data][product_data][name]":"Pop & Peel Studio", "line_items[0][quantity]":"1"
    });
    const response = await stripeFetch("https://api.stripe.com/v1/checkout/sessions", {method:"POST", headers:{Authorization:"Bearer "+secret,"Content-Type":"application/x-www-form-urlencoded","Idempotency-Key":"pop-peel-"+(live?"live-":"test-")+order.order_id},body:form});
    if (!response.ok) throw Error("Stripe unavailable");
    const session = await response.json();
    const url = new URL(session.url);
    if (session.livemode !== live || !(live ? /^cs_live_/ : /^cs_test_/).test(session.id || "") || url.origin !== "https://checkout.stripe.com" || url.username || url.password || session.amount_total !== order.total_cents || session.currency !== "usd") throw Error("Invalid Stripe session");
    if (await persist({order_id:order.order_id,request_id:selection.request_id,stripe_session_id:session.id,total_cents:session.amount_total,currency:session.currency,live:session.livemode}) !== true) throw Error("Session not persisted");
    return {url:url.href};
  };
}
