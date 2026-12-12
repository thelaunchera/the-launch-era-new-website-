import {emailVisuals,logoMarkup,heroMarkup} from "./email-visuals.mjs";
import { createPopPeelNeonQuery } from "./neon.mjs";

const origin = "https://thelaunchera.com";
const logo = origin + "/pop-and-peel/assets/EBC0DB93-10EE-4BC1-AC38-A0C151BAFA64.png";

function copy(step,locale){
 const es=locale==="es";
 if(step==="day1")return es?{subject:"¿Pudiste acceder a tu compra?",pre:"Solo queremos asegurarnos de que todo haya llegado bien.",heading:"¿Todo listo por ahí?",paragraphs:["Queríamos comprobar que pudiste abrir tu pedido y encontrar tus diseños sin problemas.","Si el enlace privado no abre, no encuentras una descarga o algo no se ve como esperabas, responde a este correo. Estamos aquí para ayudarte."],cta:"Escríbenos si necesitas ayuda",note:"Puedes volver a abrir tu pedido desde el correo original de compra."}:{subject:"Did everything arrive?",pre:"Just checking that you could access your new finds.",heading:"All set on your end?",paragraphs:["We wanted to make sure you could open your order and find everything without a hitch.","If your private link will not open, a download is missing, or something does not look right, just reply to this email. We are happy to help."],cta:"Get help",note:"You can reopen your private order from your original purchase email."};
 if(step==="day3")return es?{subject:"Una pequeña guía para tus nuevos diseños",pre:"Unos consejos rápidos para disfrutar lo que compraste.",heading:"Sácales partido a tus diseños",paragraphs:["Stickers: abre tu pedido privado y descarga cada diseño en PNG transparente para usarlo en tu planner, diario o proyecto creativo.","Tarjetas: abre tu diseño para personalizarlo y compartirlo. Si compraste un juego, usa el botón para jugar desde tu pedido.","Planners: abre la versión interactiva o descarga los archivos disponibles en tu pedido.","¿Te atascaste en algún paso? Responde a este correo y te ayudamos."],cta:"Visitar Pop & Peel",note:"Tu enlace privado está en el correo original de confirmación de compra."}:{subject:"A little guide to your new finds",pre:"A few quick tips to help you enjoy what you picked.",heading:"Make the most of your new designs",paragraphs:["Stickers: open your private order and download each transparent PNG to use in your planner, journal or creative project.","Cards: open your design to personalize and share it. If you purchased a game, use the play button in your order.","Planners: open the interactive version or download the files included with your order.","Got stuck on any step? Just reply to this email and we will help."],cta:"Visit Pop & Peel",note:"Your private link is in your original purchase confirmation email."};
 return es?{subject:"¿Cómo te ha ido con tu compra?",pre:"Nos encantaría saber si todo está funcionando bien.",heading:"Queremos saber cómo te va",paragraphs:["Ya han pasado unos días desde que recibiste tu pedido. ¿Pudiste disfrutar tus diseños?","Si algo no funciona, falta un archivo o necesitas una mano, responde a este mensaje y cuéntanos.","Y si todo salió bien, nos encantará saber qué fue lo que más te gustó. Tus comentarios nos ayudan a crear mejores colecciones."],cta:"Visitar Pop & Peel",note:"Gracias por apoyar a un pequeño estudio creativo."}:{subject:"How is everything going?",pre:"We would love to know how your order is working out.",heading:"How are you getting on?",paragraphs:["It has been a few days since your order arrived. Have you had a chance to enjoy your new designs?","If something is not working, a file is missing, or you need a hand, simply reply and tell us.","And if everything went smoothly, we would love to hear what you liked most. Your feedback helps us make better collections."],cta:"Visit Pop & Peel",note:"Thank you for supporting a small creative studio."};
}
function htmlMail(locale,c,art){
 const paras=c.paragraphs.map((p)=>'<p style="font-size:15px;line-height:1.75;color:#40343A;margin:0 0 16px">'+p+'</p>').join("");
 return '<!doctype html><html lang="'+locale+'"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><body style="margin:0;background:#FEF9F5;color:#242021;font-family:Arial,Helvetica,sans-serif"><div style="display:none;max-height:0;overflow:hidden;opacity:0">'+c.pre+'</div><table role="presentation" width="100%" cellspacing="0" cellpadding="0" bgcolor="#FEF9F5"><tr><td align="center" style="padding:28px 12px"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px"><tr><td align="center" style="padding:6px 0 24px">'+logoMarkup(art.logo)+'<div style="font-family:Georgia,serif;font-size:18px;letter-spacing:.3px;color:#242021;margin-top:7px">Pop &amp; Peel Studio</div></td></tr><tr><td align="center" bgcolor="#FAE5EE" style="border-radius:24px 24px 0 0;padding:30px 24px"><div style="font-size:10px;font-weight:bold;letter-spacing:2px;color:#65374b">LITTLE THINGS. BIG PERSONALITY.</div>'+heroMarkup(art.hero)+'<h1 style="font-size:30px;line-height:1.15;letter-spacing:-.7px;margin:12px 0 0;color:#242021">'+c.heading+'</h1></td></tr><tr><td bgcolor="#ffffff" style="padding:30px 25px;border:1px solid #FAE5EE;border-top:0;border-radius:0 0 24px 24px">'+paras+'<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-top:18px"><tr><td align="center" bgcolor="#EF8CB3" style="border:2px solid #242021;border-radius:30px"><a href="'+origin+'/pop-and-peel/" style="display:block;padding:15px 12px;font-size:15px;font-weight:bold;color:#242021;text-decoration:none">'+c.cta+'</a></td></tr></table><p style="text-align:center;font-size:12px;line-height:1.6;color:#765969;margin:18px 0 0">'+c.note+'</p><p style="font-size:14px;line-height:1.6;margin:24px 0 0">'+(locale==="es"?"Con cariño,":"With love,")+'<br><strong>Pop &amp; Peel Studio</strong></p><p style="font-size:12px;color:#765969;line-height:1.6;margin:20px 0 0">¿Necesitas ayuda? / Need a hand? <a href="mailto:hello@thelaunchera.com" style="color:#65374b">hello@thelaunchera.com</a></p></td></tr><tr><td align="center" style="padding:22px 12px;font-size:12px;line-height:1.7;color:#765969">Pop &amp; Peel Studio · Powered by The Launch Era<br><a href="'+origin+'/pop-and-peel/legal/?lang='+locale+'#privacy" style="color:#65374b">Privacy / Privacidad</a></td></tr></table></td></tr></table></body></html>';
}

export async function runPurchaseFollowups(env, { queryFactory = createPopPeelNeonQuery, send = fetch } = {}) {
  if (env.PP_NEON_TARGET !== "production" || env.PP_PURCHASE_FOLLOWUPS_ENABLED !== "true") return;
  const key = env.RESEND_API_KEY?.trim();
  if (!key) return;

  const query = queryFactory(env);
  for (let count = 0; count < 10; count++) {
    const { rows } = await query("select * from public.pp_claim_purchase_followup()");
    const job = rows[0];
    if (!job) return;

    let providerId = null;
    try {
      const message = copy(job.step, job.locale);
      const art=await emailVisuals(query,"followup-"+job.step+"-"+(job.locale==="es"?"es":"en"));
      const response = await send("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: "Bearer " + key,
          "Content-Type": "application/json",
          "Idempotency-Key": "pp-purchase-followup-" + job.order_id + "-" + job.step
        },
        body: JSON.stringify({
          from: "Pop & Peel Studio <hello@thelaunchera.com>",
          to: [job.recipient_email],
          subject: message.subject,
          html: htmlMail(job.locale, message,art),
          text: message.heading + "\n\n" + message.paragraphs.join("\n\n") + "\n\n" + message.note + "\n\nhello@thelaunchera.com",
          reply_to: "hello@thelaunchera.com"
        }),
        signal: AbortSignal.timeout(20000)
      });
      if (response.ok) {
        const result = await response.json();
        if (typeof result.id === "string" && /^[A-Za-z0-9_-]{8,128}$/.test(result.id)) providerId = result.id;
      }
    } catch {
      // An ambiguous response requires reconciliation before another send.
    }

    const result = await query("select public.pp_finish_purchase_followup($1::uuid, $2::text) as finished", [job.id, providerId]);
    if (result.rows[0]?.finished !== true) throw Error("purchase_followup_state");
  }
}
