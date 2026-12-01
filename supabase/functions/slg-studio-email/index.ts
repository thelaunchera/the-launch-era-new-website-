// Self Love Gym private Studio — authenticated inquiry reply/follow-up through Make.
const allowedOrigins = new Set([
  "https://thelaunchera.com",
  "https://www.thelaunchera.com",
  "https://thelaunchera.github.io",
]);
const makeUrl = Deno.env.get("SLG_STUDIO_EMAIL_MAKE_WEBHOOK") || "";
const url = Deno.env.get("SUPABASE_URL") || "";
const secret = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";

const cors = (origin: string | null) => ({
  "Access-Control-Allow-Origin": origin && allowedOrigins.has(origin) ? origin : "https://thelaunchera.com",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "content-type, apikey, authorization, x-client-info",
  "Vary": "Origin",
  "Cache-Control": "no-store",
});
const response = (body: unknown, status: number, origin: string | null) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", ...cors(origin) } });
const esc = (v: string) => v.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");

async function rest(path: string, init: RequestInit = {}): Promise<any> {
  const r = await fetch(url + "/rest/v1/" + path, {
    ...init,
    headers: {
      "apikey": secret,
      "Authorization": "Bearer " + secret,
      "Content-Type": "application/json",
      ...init.headers,
    },
  });
  if (!r.ok) throw new Error("Database request failed " + r.status);
  return r.status === 204 ? null : await r.json();
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin");
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(origin) });
  if (req.method !== "POST") return response({ error: "Method not allowed" }, 405, origin);
  if (origin && !allowedOrigins.has(origin)) return response({ error: "Origin not allowed" }, 403, origin);
  const authorization = req.headers.get("authorization") || "";
  if (!authorization.startsWith("Bearer ") || !url || !secret) return response({ error: "Sign in required" }, 401, origin);
  if (!makeUrl) return response({ error: "Email delivery is not configured." }, 503, origin);

  try {
    const auth = await fetch(url + "/auth/v1/user", {
      headers: { "apikey": secret, "Authorization": authorization },
    });
    if (!auth.ok) return response({ error: "Sign in required" }, 401, origin);
    const user = await auth.json();
    const admins = await rest("app_admins?select=user_id&user_id=eq." + encodeURIComponent(user.id) + "&limit=1");
    if (!Array.isArray(admins) || !admins.length) return response({ error: "Studio admin access required" }, 403, origin);

    const body = await req.json();
    const inquiryId = typeof body.inquiry_id === "string" ? body.inquiry_id : "";
    const mode = body.mode === "follow_up" ? "follow_up" : "reply";
    const subject = typeof body.subject === "string" ? body.subject.trim().slice(0, 180) : "";
    const message = typeof body.message === "string" ? body.message.trim() : "";
    if (!/^[0-9a-f-]{36}$/i.test(inquiryId) || !message || message.length > 5000) {
      return response({ error: "Add a message before sending." }, 422, origin);
    }

    const rows = await rest("slg_inquiries?select=id,email,full_name,locale&id=eq." + encodeURIComponent(inquiryId) + "&limit=1");
    if (!Array.isArray(rows) || !rows.length) return response({ error: "Inquiry not found." }, 404, origin);
    const row = rows[0];
    const to = String(row.email || "").trim().toLowerCase();
    if (!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(to)) return response({ error: "Inquiry has no valid email address." }, 422, origin);

    const displayName = String(row.full_name || "there").split(/\\s+/)[0];
    const safeName = esc(displayName);
    const safeMessage = esc(message).replaceAll("\\n", "<br>");
    const emailSubject = subject || (mode === "follow_up" ? "Following up — Self Love Gym" : "Re: Self Love Gym inquiry");
    const html = '<div style="font-family:Arial,sans-serif;line-height:1.7;color:#242124;max-width:620px"><p>Hi ' + safeName + ',</p><p>' + safeMessage + '</p><p>Best,<br><strong>Self Love Gym</strong></p></div>';

    const sent = await fetch(makeUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: mode === "follow_up" ? "studio_inquiry_follow_up" : "studio_inquiry_reply",
        customer_email: to,
        customer_name: displayName,
        business_name: "Self Love Gym",
        reply_to: "hello@thelaunchera.com",
        email_subject: emailSubject,
        email_html: html,
        email_text: message + "\\n\\nSelf Love Gym",
        inquiry_id: inquiryId,
        source: "slg_inquiries",
      }),
      signal: AbortSignal.timeout(15000),
    });
    if (!sent.ok) throw new Error("Make did not accept the email request.");

    const now = new Date().toISOString();
    const changes = mode === "follow_up"
      ? { follow_up_at: now, status: "in_progress", updated_at: now }
      : { last_response_at: now, status: "contacted", updated_at: now };
    await rest("slg_inquiries?id=eq." + encodeURIComponent(inquiryId), {
      method: "PATCH",
      headers: { "Prefer": "return=minimal" },
      body: JSON.stringify(changes),
    });
    return response({ ok: true, queued: true }, 200, origin);
  } catch (e) {
    console.error("Self Love Gym Studio email error", e instanceof Error ? e.message : "unknown");
    return response({ error: e instanceof Error ? e.message : "Could not send email." }, 502, origin);
  }
});
