const PROJECT = Deno.env.get("SUPABASE_URL") ?? "";
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const ALLOWED = new Set(["https://thelaunchera.com", "https://www.thelaunchera.com", "http://localhost:5173"]);\nconst allowedOrigin = (origin: string) => ALLOWED.has(origin) || /^https:\\/\\/[a-z0-9-]+\\.the-launch-era-new-website\\.pages\\.dev$/i.test(origin);
const SENDER = "Self Love Gym <hello@thelaunchera.com>";
const REPLY_ADDRESS = "coaching@thelaunchera.com";
const RECEIVING_ADDRESS = "d2021805@nupelke.resend.app";

const cors = (req: Request) => {
  const origin = req.headers.get("origin") ?? "";
  return {
    "Access-Control-Allow-Origin": allowedOrigin(origin) ? origin : "https://thelaunchera.com",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin"
  };
};
const json = (req: Request, body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors(req), "Content-Type": "application/json", "Cache-Control": "no-store" } });

async function coach(req: Request) {
  const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!token) throw new Error("Sign in required");
  const auth = await fetch(PROJECT + "/auth/v1/user", {
    headers: { apikey: SERVICE_KEY, Authorization: "Bearer " + token }
  });
  if (!auth.ok) throw new Error("Sign in required");
  const user = await auth.json();
  const approval = await fetch(PROJECT + "/rest/v1/rpc/coach_is_approved", {
    method: "POST",
    headers: { apikey: SERVICE_KEY, Authorization: "Bearer " + token, "Content-Type": "application/json" },
    body: "{}"
  });
  if (!approval.ok || await approval.json() !== true) throw new Error("Active Coach Desk access required");
  return user;
}
async function db(path: string, init: RequestInit = {}) {
  const r = await fetch(PROJECT + "/rest/v1/" + path, {
    ...init,
    headers: { apikey: SERVICE_KEY, Authorization: "Bearer " + SERVICE_KEY, "Content-Type": "application/json", ...init.headers }
  });
  const t = await r.text();
  if (!r.ok) throw new Error("Email data operation failed: " + r.status + " " + t.slice(0, 180));
  return t ? JSON.parse(t) : null;
}
async function routes(): Promise<Record<string, string>> {
  const value = await db("rpc/slg_coach_email_routes", { method: "POST", body: "{}" });
  if (!value?.send || !value?.inbox || !value?.thread || !value?.reply) throw new Error("Coach email routing is not configured.");
  return value;
}
async function make(url: string, payload: Record<string, unknown>) {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(18000)
  });
  const raw = await response.text();
  let data: any = null;
  try { data = raw ? JSON.parse(raw) : null; } catch { data = { message: raw }; }
  if (!response.ok || data?.ok === false) {
    throw new Error(data?.error || data?.message || "Email provider did not accept the request.");
  }
  return data;
}
const escapeHtml = (value: string) => value
  .replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
  .replaceAll('"', "&quot;").replaceAll("'", "&#39;");
const validEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors(req) });
  if (req.method !== "POST") return json(req, { error: "Method not allowed" }, 405);
  const origin = req.headers.get("origin") ?? "";
  if (origin && !allowedOrigin(origin)) return json(req, { error: "Origin not allowed" }, 403);
  try {
    const user = await coach(req);
    const body = await req.json();
    const action = String(body.action ?? "");
    if (action === "status") {
      return json(req, {
        ok: true, connected: true, email: REPLY_ADDRESS, provider: "Resend",
        sender: SENDER, replyInbox: REPLY_ADDRESS,
        inboundReady: false, receivingAddress: RECEIVING_ADDRESS
      });
    }
    if (action === "preferences") {
      if (body.update) {
        const allowed = ["inquiry_followups", "new_client_followups", "session_reminders", "checkin_reminders"];
        const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
        for (const key of allowed) if (typeof body.update[key] === "boolean") patch[key] = body.update[key];
        await db("coach_email_preferences?on_conflict=coach_id", {
          method: "POST",
          headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
          body: JSON.stringify({ coach_id: user.id, ...patch })
        });
      }
      const rows = await db("coach_email_preferences?coach_id=eq." + encodeURIComponent(user.id) + "&select=*&limit=1");
      return json(req, { ok: true, preferences: rows?.[0] ?? {
        inquiry_followups: false, new_client_followups: false, session_reminders: false, checkin_reminders: false
      } });
    }
    const urls = await routes();
    if (action === "send") {
      const to = String(body.to ?? "").trim().toLowerCase();
      const subject = String(body.subject ?? "").trim();
      const message = String(body.body ?? "").trim();
      if (!validEmail(to) || !subject || !message || subject.length > 200 || message.length > 12000) {
        return json(req, { error: "Enter a valid recipient, subject and message." }, 400);
      }
      const eventKey = String(body.eventKey ?? crypto.randomUUID()).slice(0, 120);
      const html = "<div style='font-family:Arial,sans-serif;line-height:1.7;color:#191919'>" +
        escapeHtml(message).replaceAll("\n", "<br>") + "</div>";
      const sent = await make(urls.send, {
        type: "slg_coach_email", customer_email: to, email_subject: subject,
        email_html: html, email_text: message, reply_to: REPLY_ADDRESS,
        coach_id: user.id, event_key: eventKey,
        idempotency_key: "slg-coach-" + user.id + "-" + eventKey
      });
      await db("coach_email_log", {
        method: "POST",
        body: JSON.stringify({
          coach_id: user.id, recipient: to, subject,
          provider_message_id: sent.id ?? null, thread_id: null,
          event_key: eventKey, status: "sent"
        })
      });
      return json(req, { ok: true, id: sent.id ?? null, from: SENDER, replyTo: REPLY_ADDRESS });
    }
    if (action === "inbox") {
      const limit = Math.max(1, Math.min(50, Number(body.limit) || 20));
      const result = await make(urls.inbox, { action: "inbox", limit });
      return json(req, { ok: true, threads: Array.isArray(result?.data) ? result.data : [], has_more: !!result?.has_more });
    }
    if (action === "thread") {
      const threadId = String(body.threadId ?? "");
      if (!/^[0-9a-f-]{36}$/i.test(threadId)) return json(req, { error: "Invalid conversation." }, 400);
      const result = await make(urls.thread, { thread_id: threadId });
      return json(req, { ok: true, messages: Array.isArray(result?.data) ? result.data : [] });
    }
    if (action === "reply") {
      const threadId = String(body.threadId ?? "");
      const emailId = String(body.emailId ?? "");
      const message = String(body.body ?? "").trim();
      if (!/^[0-9a-f-]{36}$/i.test(threadId) || !/^[0-9a-f-]{36}$/i.test(emailId) || !message || message.length > 12000) {
        return json(req, { error: "Choose a conversation and enter a reply." }, 400);
      }
      const result = await make(urls.reply, { action: "reply", thread_id: threadId, email_id: emailId, text: message });
      return json(req, { ok: true, id: result?.id ?? null });
    }
    return json(req, { error: "Unknown email action" }, 400);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Email request failed";
    const status = message === "Sign in required" ? 401 : message === "Active Coach Desk access required" ? 403 : 503;
    return json(req, { error: message }, status);
  }
});
