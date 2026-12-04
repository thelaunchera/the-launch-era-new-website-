const ENV = (name: string) => Deno.env.get(name) || "";
const origin = "https://thelaunchera.com";
const project = ENV("SUPABASE_URL");
const service = ENV("SUPABASE_SERVICE_ROLE_KEY");
const resendKey = ENV("RESEND_API_KEY");
const encoder = new TextEncoder();

const cors = {
  "Access-Control-Allow-Origin": origin,
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "content-type",
  "Vary": "Origin",
  "Cache-Control": "no-store",
  "Referrer-Policy": "no-referrer",
  "X-Content-Type-Options": "nosniff",
};
const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, "Content-Type": "application/json; charset=utf-8" },
  });
const generic = {
  ok: true,
  message: "If we find an eligible purchase for that email, we’ll send the Bonus Vault gift shortly. Please check your inbox and spam folder.",
};

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[c] || c);
}

async function fingerprint(label: string, value: string) {
  const secret = ENV("POP_PEEL_ACCESS_SECRET") || service;
  if (secret.length < 32) throw new Error("Signing key unavailable");
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    encoder.encode(label + ":" + value),
  );
  return Array.from(new Uint8Array(signature), (b) => b.toString(16).padStart(2, "0")).join("");
}

async function rpc(name: string, body: unknown) {
  if (!project || !service) throw new Error("Database unavailable");
  const response = await fetch(project + "/rest/v1/rpc/" + name, {
    method: "POST",
    headers: {
      apikey: service,
      Authorization: "Bearer " + service,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error("Database request failed");
  const raw = await response.text();
  if (!raw.trim()) return null; // PostgREST returns an empty body for void RPCs.
  try {
    return JSON.parse(raw);
  } catch {
    throw new Error("Database returned an invalid response");
  }
}

async function mark(id: string, status: "accepted" | "failed" | "unknown", providerId?: string) {
  await rpc("pp_mark_purchase_bonus_claim", {
    p_id: id,
    p_status: status,
    p_provider_id: providerId || null,
  });
}

function emailContent(title: string, url: string, language: "en" | "es", cover: string) {
  const es = language === "es";
  const safeTitle = escapeHtml(title);
  const subject = es
    ? "Tu regalo Bonus Vault está listo | Pop & Peel Studio"
    : "Your Bonus Vault gift is ready | Pop & Peel Studio";
  const heading = es ? "Un regalo para ti." : "A little gift for you.";
  const intro = es
    ? "Gracias por elegir Pop & Peel Studio. Tu regalo digital incluido con tu compra ya está listo."
    : "Thank you for choosing Pop & Peel Studio. Your digital gift, included with your purchase, is ready.";
  const button = es ? "Acceder a mi regalo" : "Access your bonus";
  const note = es
    ? "Guarda este correo para volver a tu colección cuando quieras."
    : "Keep this email so you can return to your collection whenever you like.";
  const text = [
    heading,
    intro,
    "",
    title,
    button + ": " + url,
    "",
    note,
    "Pop & Peel Studio",
    "hello@thelaunchera.com",
  ].join("\n");
  const html = `<!doctype html><html lang="${language}"><body style="margin:0;padding:0;background:#FEF9F5;color:#242021;font-family:Arial,Helvetica,sans-serif"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" bgcolor="#FEF9F5"><tr><td align="center" style="padding:28px 12px"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px"><tr><td align="center" style="padding:6px 0 22px"><img src="https://thelaunchera.com/pop-and-peel/assets/checkout-logo.png?v=20261204?v=20261204" alt="Pop &amp; Peel Studio" width="158" style="display:block;width:158px;height:auto"></td></tr><tr><td bgcolor="#FAE5EE" style="border-radius:24px 24px 0 0;padding:30px 24px;text-align:center"><div style="font-size:11px;font-weight:bold;letter-spacing:2px;color:#65374b">BONUS VAULT</div><h1 style="font-family:Georgia,serif;font-size:34px;line-height:1.15;font-weight:normal;margin:14px 0 8px">${heading}</h1><p style="font-size:15px;line-height:1.65;margin:0">${intro}</p></td></tr><tr><td bgcolor="#ffffff" style="padding:26px;border:1px solid #FAE5EE;border-top:0;border-radius:0 0 24px 24px"><div style="padding:18px;border:1px solid #ead3df;border-radius:18px;background:#fffaf5;text-align:center"><img src="${cover}" width="340" alt="${safeTitle}" style="display:block;width:100%;max-width:340px;height:auto;margin:0 auto 14px;border-radius:12px"><h2 style="font-family:Georgia,serif;font-size:24px;font-weight:normal;margin:8px 0 16px">${safeTitle}</h2><a href="${escapeHtml(url)}" style="display:inline-block;padding:14px 24px;background:#79425C;color:#fff;text-decoration:none;border-radius:28px;font-weight:bold">${button}</a></div><p style="font-size:13px;line-height:1.7;color:#765969;margin:20px 0 0">${note}</p><p style="font-size:14px;line-height:1.7;margin:24px 0 0">${es ? "Con cariño," : "With love,"}<br><strong>Pop &amp; Peel Studio</strong></p><p style="font-size:12px;color:#765969;line-height:1.6;margin:18px 0 0"><a href="mailto:hello@thelaunchera.com" style="color:#65374b">hello@thelaunchera.com</a></p></td></tr><tr><td align="center" style="padding:22px 12px;font-size:12px;line-height:1.7;color:#765969">Pop &amp; Peel Studio · Powered by The Launch Era<br><a href="https://thelaunchera.com/pop-and-peel/" style="color:#65374b">${es ? "Explora la tienda" : "Explore the shop"}</a></td></tr></table></td></tr></table></body></html>`;
  return { subject, text, html };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (req.headers.get("origin") !== origin) return reply({ ok: false, message: "Request not allowed." }, 403);
  if (req.method !== "POST") return reply({ ok: false, message: "Method not allowed." }, 405);
  if (!resendKey) return reply({ ok: false, message: "Email service is temporarily unavailable. Please try again." }, 503);

  let body: any;
  try {
    body = await req.json();
  } catch {
    return reply({ ok: false, message: "Enter a valid email address." }, 400);
  }

  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  if (typeof body?.website === "string" && body.website.trim()) return reply(generic);
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return reply({ ok: false, message: "Enter a valid email address." }, 400);
  }

  try {
    const ip = (req.headers.get("cf-connecting-ip") || req.headers.get("x-forwarded-for")?.split(",")[0] || "unknown").trim();
    const [emailFingerprint, ipFingerprint] = await Promise.all([
      fingerprint("pp-bonus-email", email),
      fingerprint("pp-bonus-ip", ip),
    ]);
    const claim = await rpc("pp_claim_purchase_bonus", {
      p_email: email,
      p_email_fingerprint: emailFingerprint,
      p_ip_fingerprint: ipFingerprint,
    });

    if (claim?.status !== "claimed") return reply(generic);
    const deliveryUrl = String(claim.delivery_url || "");
    const parsed = new URL(deliveryUrl);
    if (!["canva.link", "www.canva.com", "canva.com"].includes(parsed.hostname) || parsed.protocol !== "https:") {
      await mark(String(claim.attempt_id), "failed");
      return reply({ ok: false, message: "We couldn’t prepare your bonus email. Please try again." }, 503);
    }

    const resourceKey = String(claim.resource_key || "");
    const covers: Record<string, string> = {
      "carousel-sticker-bundle": "https://thelaunchera.com/pop-and-peel/assets/pp-bonus-carousel-sticker-bundle.png",
      "editorial-carousel-covers": "https://thelaunchera.com/pop-and-peel/assets/pp-bonus-editorial-carousel-covers.png",
      "matcha-carousels": "https://thelaunchera.com/pop-and-peel/assets/pp-bonus-matcha-carousels.png",
    };
    const cover = covers[resourceKey];
    if (!cover) {
      await mark(String(claim.attempt_id), "failed");
      return reply({ ok: false, message: "We couldn’t prepare your bonus email. Please try again." }, 503);
    }

    const language: "en" | "es" = claim.language === "es" ? "es" : "en";
    const content = emailContent(String(claim.title || "Your Bonus Vault gift"), deliveryUrl, language, cover);
    let sent: any;
    try {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: "Bearer " + resendKey,
          "Content-Type": "application/json",
          "Idempotency-Key": "pp-bonus-claim-" + String(claim.attempt_id),
        },
        body: JSON.stringify({
          from: "Pop & Peel Studio <hello@thelaunchera.com>",
          to: [email],
          reply_to: "hello@thelaunchera.com",
          subject: content.subject,
          text: content.text,
          html: content.html,
        }),
        signal: AbortSignal.timeout(12000),
      });
      sent = await response.json().catch(() => ({}));
      if (!response.ok || typeof sent?.id !== "string") {
        await mark(String(claim.attempt_id), "failed");
        return reply({ ok: false, message: "We couldn’t send your bonus email just now. Please try again." }, 503);
      }
    } catch {
      await mark(String(claim.attempt_id), "unknown").catch(() => null);
      return reply({ ok: false, message: "We couldn’t confirm the email delivery. Please wait a few minutes before trying again." }, 503);
    }

    await mark(String(claim.attempt_id), "accepted", sent.id);
    return reply(generic);
  } catch {
    return reply({ ok: false, message: "We couldn’t process your request just now. Please try again." }, 503);
  }
});
