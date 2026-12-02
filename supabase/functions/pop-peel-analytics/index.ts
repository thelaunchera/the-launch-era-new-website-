const allowedOrigins = new Set(["https://thelaunchera.com", "https://www.thelaunchera.com"]);
const project = Deno.env.get("SUPABASE_URL") || "";
const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
const eventNames = new Set(["page_view", "view_item", "select_item", "view_cart", "add_to_cart", "remove_from_cart", "begin_checkout", "checkout_created", "freebie_requested", "select_category", "game_opened", "game_clue_found", "game_completed"]);
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const bot = /bot|crawler|spider|headless|lighthouse|pagespeed|playwright|puppeteer|selenium|webdriver|monitor|uptime|facebookexternalhit|whatsapp|slackbot|discordbot|twitterbot/i;
const cors = (origin: string) => ({
  "Access-Control-Allow-Origin": origin,
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "content-type",
  "Vary": "Origin",
  "Cache-Control": "no-store",
  "Content-Type": "application/json; charset=utf-8"
});
const reply = (origin: string, status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: cors(origin) });
const clean = (value: unknown, max = 120): string | null => {
  if (typeof value !== "string") return null;
  const v = value.trim().replace(/[\r\n\u0000-\u001f<>]/g, "").slice(0, max);
  return v || null;
};
Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin") || "";
  if (!allowedOrigins.has(origin)) return new Response(null, { status: 403 });
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(origin) });
  if (req.method !== "POST") return reply(origin, 405, { status: "method_not_allowed" });
  if (!project || !serviceKey) return reply(origin, 503, { status: "unavailable" });
  const agent = req.headers.get("user-agent") || "";
  const detectedBot = bot.test(agent);
  if (!(req.headers.get("content-type") || "").includes("application/json")) return reply(origin, 415, { status: "invalid" });
  try {
    const raw = await req.text();
    if (raw.length > 4096) return reply(origin, 413, { status: "invalid" });
    const d = JSON.parse(raw);
    if (!d || typeof d !== "object" || Array.isArray(d) || !eventNames.has(d.event_name)) {
      return reply(origin, 400, { status: "invalid" });
    }
    if (!uuid.test(d.event_id || "") || !uuid.test(d.session_id || "")) return reply(origin, 400, { status: "invalid" });
    const visitorId = uuid.test(d.visitor_id || "") ? d.visitor_id : null;
    const trafficClass = detectedBot || d.traffic_class === "bot" ? "bot" : ["visitor","internal","test"].includes(d.traffic_class) ? d.traffic_class : "unclassified";
    const path = clean(d.page_path, 240);
    if (!path || !path.startsWith("/") || path.includes("?") || path.includes("#")) return reply(origin, 400, { status: "invalid" });
    const device = ["mobile", "tablet", "desktop"].includes(d.device_category) ? d.device_category : "unknown";
    const language = ["en", "es"].includes(d.language) ? d.language : null;
    const entityType = ["sticker", "pack", "category", "product", "card", "planner", "game"].includes(d.entity_type) ? d.entity_type : null;
    const referrerHost = (() => {
      const host = clean(d.referrer_host, 160);
      return host && /^[a-z0-9.-]+$/i.test(host) ? host.toLowerCase() : null;
    })();
    const row = {
      event_id: d.event_id,
      session_id: d.session_id,
      visitor_id: visitorId,
      traffic_class: trafficClass,
      event_name: d.event_name,
      page_path: path,
      referrer_host: referrerHost,
      utm_source: clean(d.utm_source),
      utm_medium: clean(d.utm_medium),
      utm_campaign: clean(d.utm_campaign),
      utm_content: clean(d.utm_content),
      utm_term: clean(d.utm_term),
      device_category: device,
      language,
      entity_type: entityType,
      entity_id: clean(d.entity_id, 160)
    };
    const response = await fetch(project + "/rest/v1/pp_analytics_events?on_conflict=event_id", {
      method: "POST",
      headers: {
        apikey: serviceKey,
        Authorization: "Bearer " + serviceKey,
        "Content-Type": "application/json",
        Prefer: "resolution=ignore-duplicates,return=minimal"
      },
      body: JSON.stringify(row),
      signal: AbortSignal.timeout(7000)
    });
    if (!response.ok) {
      console.error("Analytics insert failed", response.status);
      return reply(origin, 503, { status: "unavailable" });
    }
    return reply(origin, 202, { status: "accepted" });
  } catch {
    return reply(origin, 400, { status: "invalid" });
  }
});