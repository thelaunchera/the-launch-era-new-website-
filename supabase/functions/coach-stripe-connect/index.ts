const PROJECT = Deno.env.get("SUPABASE_URL") ?? "";
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const STRIPE_KEY = Deno.env.get("STRIPE_SECRET_KEY") ?? "";
const EXPECT_LIVE = Deno.env.get("STRIPE_LIVEMODE") === "true";
const STRIPE_V2_VERSION = "2026-11-18.endive";
const APP_URL = "https://thelaunchera.com/apps/self-love-gym/";
const ALLOWED = new Set(["https://thelaunchera.com","https://www.thelaunchera.com","http://localhost:5173"]);
const cors = (req: Request) => {
  const origin = req.headers.get("origin") ?? "";
  return {
    "Access-Control-Allow-Origin": ALLOWED.has(origin) ? origin : "https://thelaunchera.com",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
};
const json = (req: Request, body: unknown, status=200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors(req), "Content-Type":"application/json", "Cache-Control":"no-store" } });
async function requireCoach(req: Request) {
  const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!token || !PROJECT || !SERVICE_KEY) throw new Error("Sign in required");
  const response = await fetch(PROJECT + "/auth/v1/user", { headers: { apikey:SERVICE_KEY, Authorization:"Bearer " + token } });
  if (!response.ok) throw new Error("Sign in required");
  const user = await response.json();
  const approved = await fetch(PROJECT + "/rest/v1/rpc/coach_is_approved", {
    method:"POST", headers:{ apikey:SERVICE_KEY, Authorization:"Bearer " + token, "Content-Type":"application/json" }, body:"{}"
  });
  if (!approved.ok || await approved.json() !== true) throw new Error("Active Coach Desk access required");
  return { user };
}
async function db(path: string, init: RequestInit = {}) {
  const response = await fetch(PROJECT + "/rest/v1/" + path, {
    ...init,
    headers:{ apikey:SERVICE_KEY, Authorization:"Bearer " + SERVICE_KEY, "Content-Type":"application/json", ...init.headers },
  });
  const text = await response.text();
  if (!response.ok) throw new Error("Database operation failed: " + response.status);
  return text ? JSON.parse(text) : null;
}
function assertStripeMode() {
  if (!STRIPE_KEY) throw new Error("Stripe test credentials are not configured");
  if (EXPECT_LIVE !== STRIPE_KEY.startsWith("sk_live_") || (!EXPECT_LIVE && !STRIPE_KEY.startsWith("sk_test_"))) {
    throw new Error("Stripe key mode does not match STRIPE_LIVEMODE");
  }
}
async function stripeV2(path: string, method="GET", body?: unknown, idempotencyKey?: string) {
  assertStripeMode();
  const headers: Record<string,string> = {
    Authorization:"Bearer " + STRIPE_KEY,
    "Stripe-Version":STRIPE_V2_VERSION,
  };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (idempotencyKey) headers["Idempotency-Key"] = idempotencyKey;
  const response = await fetch("https://api.stripe.com" + path, {
    method, headers, body:body === undefined ? undefined : JSON.stringify(body)
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data?.error?.message ?? "Stripe Accounts v2 request failed");
  return data;
}
function accountState(account: any) {
  const merchant = account?.configuration?.merchant ?? {};
  const card = merchant?.capabilities?.card_payments ?? {};
  const payouts = merchant?.capabilities?.stripe_balance?.payouts ?? {};
  const entries = account?.requirements?.entries ?? [];
  const due = entries.filter((entry: any) => ["currently_due","past_due"].includes(entry.status)).map((entry: any) => entry.requirement ?? entry.id ?? entry.type ?? "verification");
  const chargesEnabled = card.status === "active";
  const payoutsEnabled = payouts.status === "active";
  return {
    country:account?.identity?.country ?? "US",
    details_submitted:due.length === 0,
    charges_enabled:chargesEnabled,
    payouts_enabled:payoutsEnabled,
    requirements_due:due,
    disabled_reason:card.status_details?.code ?? payouts.status_details?.code ?? null,
  };
}
async function retrieveAccount(accountId: string) {
  const query = new URLSearchParams();
  ["configuration.merchant","identity","requirements","defaults"].forEach(value => query.append("include[]",value));
  return stripeV2("/v2/core/accounts/"+encodeURIComponent(accountId)+"?"+query.toString());
}
async function syncAccount(coachId: string, account: any) {
  const state=accountState(account);
  const row = {
    coach_id:coachId, stripe_account_id:account.id, country:state.country,
    details_submitted:state.details_submitted, charges_enabled:state.charges_enabled,
    payouts_enabled:state.payouts_enabled, requirements_due:state.requirements_due,
    disabled_reason:state.disabled_reason, livemode:EXPECT_LIVE, updated_at:new Date().toISOString()
  };
  await db("coach_stripe_accounts?on_conflict=coach_id", { method:"POST", headers:{Prefer:"resolution=merge-duplicates,return=minimal"}, body:JSON.stringify(row) });
  return row;
}
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers:cors(req) });
  if (req.method !== "POST") return json(req,{error:"Method not allowed"},405);
  const origin=req.headers.get("origin") ?? "";
  if (origin && !ALLOWED.has(origin)) return json(req,{error:"Origin not allowed"},403);
  try {
    const { user } = await requireCoach(req);
    const body = await req.json().catch(()=>({}));
    const action = String(body.action ?? "status");
    if (action !== "status" && action !== "onboard") return json(req,{error:"Unknown action"},400);
    const rows = await db("coach_stripe_accounts?coach_id=eq."+encodeURIComponent(user.id)+"&select=*&limit=1");
    let accountId = rows?.[0]?.stripe_account_id ?? null;
    if (action === "status" && !accountId) return json(req,{ok:true,connected:false,status:"not_connected",chargesEnabled:false,payoutsEnabled:false,detailsSubmitted:false,requirementsDue:[]});
    if (action === "onboard") {
      if (!accountId) {
        const include = new URLSearchParams();
        ["configuration.merchant","identity","requirements","defaults"].forEach(value => include.append("include[]",value));
        const created = await stripeV2("/v2/core/accounts?"+include.toString(),"POST",{
          contact_email:user.email ?? undefined,
          identity:{country:"US"},
          dashboard:"full",
          defaults:{responsibilities:{fees_collector:"stripe",losses_collector:"stripe"}},
          configuration:{merchant:{capabilities:{
            card_payments:{requested:true},
            stripe_balance:{payouts:{requested:true}}
          }}}
        },"coach-connect-"+user.id);
        accountId = created.id;
        await db("coach_stripe_accounts?on_conflict=coach_id",{method:"POST",headers:{Prefer:"resolution=merge-duplicates,return=minimal"},body:JSON.stringify({coach_id:user.id,stripe_account_id:accountId,country:"US",livemode:EXPECT_LIVE,updated_at:new Date().toISOString()})});
      }
      const account = await retrieveAccount(accountId);
      const synced = await syncAccount(user.id,account);
      if (synced.charges_enabled && synced.payouts_enabled) {
        return json(req,{ok:true,connected:true,status:"active",accountId,chargesEnabled:synced.charges_enabled,payoutsEnabled:synced.payouts_enabled,detailsSubmitted:synced.details_submitted});
      }
      const link = await stripeV2("/v2/core/account_links","POST",{
        account:accountId,
        use_case:{
          type:"account_onboarding",
          account_onboarding:{
            refresh_url:APP_URL+"?stripe=refresh",
            return_url:APP_URL+"?stripe=return",
            collection_options:{fields:"eventually_due"}
          }
        }
      });
      return json(req,{ok:true,connected:false,status:"onboarding",url:link.url,accountId});
    }
    const account = await retrieveAccount(accountId);
    const synced = await syncAccount(user.id,account);
    const status = synced.charges_enabled && synced.payouts_enabled ? "active" : synced.details_submitted ? "restricted" : "onboarding";
    return json(req,{ok:true,connected:true,status,accountId,chargesEnabled:synced.charges_enabled,payoutsEnabled:synced.payouts_enabled,detailsSubmitted:synced.details_submitted,requirementsDue:synced.requirements_due,disabledReason:synced.disabled_reason});
  } catch (error) {
    const message=error instanceof Error?error.message:"Unable to process Stripe connection";
    const status=message==="Sign in required"?401:message==="Active Coach Desk access required"?403:503;
    return json(req,{error:status===503?"Stripe connection is not ready. Check that Accounts v2 is enabled and the test API key is configured.":message},status);
  }
});
