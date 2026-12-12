CREATE OR REPLACE FUNCTION public.pp_render_purchase_email(p_email text, p_locale text, p_download text, p_title text, p_price text, p_thumbnail text, p_bonus_title text, p_bonus_url text, p_bonus_cover text, p_test boolean DEFAULT false)
 RETURNS text
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare es boolean:=p_locale='es'; h text; subject text; heading text; intro text; plain text; dlabel text; 
begin
if p_thumbnail is null and not p_test and p_download like 'https://thelaunchera.com/pop-and-peel/download/?%' and split_part(p_download,'#',2) ~ '^[A-Za-z0-9_-]{43}case when es then '¡Gracias por tu compra! | Pop & Peel Studio' else 'Thank you for your purchase! | Pop & Peel Studio' end;
heading:=case when es then 'Un poquito de felicidad para ti.' else 'A little happiness, just for you.' end;
intro:=case when es then 'Gracias por elegir Pop & Peel Studio. Tu compra está lista.' else 'Thank you for choosing Pop & Peel Studio. Your purchase is ready.' end;
dlabel:=case when es then 'Descargar mi compra' else 'Download my purchase' end;
if p_test then subject:='[PRIVATE TEST — NO CHARGE] '||subject; end if;
h:='<!doctype html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;background:#FBE9E8;font-family:Arial,sans-serif;color:#191919"><table width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#FBE9E8"><tr><td align="center" style="padding:24px 10px"><table width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#FFF8EF" style="max-width:560px;border-radius:22px"><tr><td align="center" style="padding:24px"><img src="https://thelaunchera.com/pop-and-peel/assets/checkout-logo.png" width="150" height="48" alt="Pop &amp; Peel Studio" style="display:block;width:150px;height:auto"><p style="font:bold 14px Arial,sans-serif;color:#79425c;margin:8px 0 0">POP &amp; PEEL STUDIO</p></td></tr><tr><td style="padding:0 26px 26px"><h1 style="font-family:Georgia,serif;font-size:32px;line-height:38px;font-weight:normal;color:#191919">'||heading||'</h1><p style="font-size:15px;line-height:24px;color:#40343A">'||intro||'</p>';
if p_test then h:=h||'<p style="font-size:12px;color:#835369">PRIVATE TEST · No payment was made. Download button is a demonstration only.</p>'; end if;
if p_thumbnail is not null then h:=h||'<img src="'||public.pp_mail_escape(p_thumbnail)||'" width="180" height="180" alt="Purchased design" style="display:block;width:100%;max-width:180px;height:auto;margin:12px auto;border-radius:12px">'; end if;
h:=h||'<p style="font-size:17px;font-weight:bold;line-height:24px;color:#191919">'||public.pp_mail_escape(p_title)||'</p><p style="font-size:15px;color:#191919">'||public.pp_mail_escape(p_price)||'</p><table width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td align="center" bgcolor="#191919" style="border-radius:12px"><a href="'||public.pp_mail_escape(p_download)||'" style="display:block;padding:15px;color:#fff;font-size:15px;font-weight:bold;text-decoration:none">'||dlabel||'</a></td></tr></table>';
plain:=intro||chr(10)||p_title||' — '||p_price||chr(10)||dlabel||': '||p_download;
if p_bonus_url is not null and p_bonus_title is not null then
h:=h||'<table width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="padding:24px 0 0"><h2 style="font-family:Georgia,serif;font-size:26px;font-weight:normal;color:#191919">A little extra, on us</h2>';
if p_bonus_cover is not null then h:=h||'<img src="'||public.pp_mail_escape(p_bonus_cover)||'" width="400" height="500" alt="'||public.pp_mail_escape(p_bonus_title)||'" style="display:block;width:100%;max-width:400px;height:auto;border-radius:12px;margin:0 auto">'; end if;
h:=h||'<p style="font-size:17px;line-height:24px;color:#191919">'||public.pp_mail_escape(p_bonus_title)||'</p><table width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td align="center" bgcolor="#191919" style="border-radius:12px"><a href="'||public.pp_mail_escape(p_bonus_url)||'" style="display:block;padding:15px;color:#fff;font-weight:bold;text-decoration:none">Open my gift</a></td></tr></table></td></tr></table>';
plain:=plain||chr(10)||chr(10)||'A little extra, on us'||chr(10)||p_bonus_title||chr(10)||'Open my gift: '||p_bonus_url;
end if;
h:=h||'<p style="font-size:14px;line-height:23px;color:#40343A">Pop &amp; Peel Studio</p><p style="font-size:12px;line-height:18px;color:#59454D">Powered by The Launch Era · <a href="https://thelaunchera.com/pop-and-peel/legal/?lang=en#privacy">Privacy</a> · <a href="https://www.instagram.com/popandpeelstudio/">Instagram</a></p></td></tr></table></td></tr></table></body></html>';
return jsonb_build_object('from','Pop & Peel Studio <hello@thelaunchera.com>','to',jsonb_build_array(p_email),'subject',subject,'text',case when p_test then 'PRIVATE TEST — NO CHARGE'||chr(10)||plain else plain end,'html',h,'reply_to','hello@thelaunchera.com')::text;
end $function$
 then
 select 'https://thelaunchera.com/pop-and-peel/planners/previews/'||p.edition||'-preview-approved.jpg' into p_thumbnail
 from public.shop_checkout_attempts a join public.shop_order_planners p on p.order_id=a.order_id
 where a.access_token_hash=encode(extensions.digest(convert_to(split_part(p_download,'#',2),'UTF8'),'sha256'),'hex')
 and a.access_revoked_at is null and p.edition in ('everyday','wellness','creative','money')
 order by p.edition limit 1;
end if;
subject:=case when es then '¡Gracias por tu compra! | Pop & Peel Studio' else 'Thank you for your purchase! | Pop & Peel Studio' end;
heading:=case when es then 'Un poquito de felicidad para ti.' else 'A little happiness, just for you.' end;
intro:=case when es then 'Gracias por elegir Pop & Peel Studio. Tu compra está lista.' else 'Thank you for choosing Pop & Peel Studio. Your purchase is ready.' end;
dlabel:=case when es then 'Descargar mi compra' else 'Download my purchase' end;
if p_test then subject:='[PRIVATE TEST — NO CHARGE] '||subject; end if;
h:='<!doctype html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;background:#FBE9E8;font-family:Arial,sans-serif;color:#191919"><table width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#FBE9E8"><tr><td align="center" style="padding:24px 10px"><table width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#FFF8EF" style="max-width:560px;border-radius:22px"><tr><td align="center" style="padding:24px"><img src="https://thelaunchera.com/pop-and-peel/assets/checkout-logo.png" width="150" height="48" alt="Pop &amp; Peel Studio" style="display:block;height:auto"></td></tr><tr><td style="padding:0 26px 26px"><h1 style="font-family:Georgia,serif;font-size:32px;line-height:38px;font-weight:normal;color:#191919">'||heading||'</h1><p style="font-size:15px;line-height:24px;color:#40343A">'||intro||'</p>';
if p_test then h:=h||'<p style="font-size:12px;color:#835369">PRIVATE TEST · No payment was made. Download button is a demonstration only.</p>'; end if;
if p_thumbnail is not null then h:=h||'<img src="'||public.pp_mail_escape(p_thumbnail)||'" width="180" height="180" alt="Purchased design" style="display:block;width:100%;max-width:180px;height:auto;margin:12px auto;border-radius:12px">'; end if;
h:=h||'<p style="font-size:17px;font-weight:bold;line-height:24px;color:#191919">'||public.pp_mail_escape(p_title)||'</p><p style="font-size:15px;color:#191919">'||public.pp_mail_escape(p_price)||'</p><table width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td align="center" bgcolor="#191919" style="border-radius:12px"><a href="'||public.pp_mail_escape(p_download)||'" style="display:block;padding:15px;color:#fff;font-size:15px;font-weight:bold;text-decoration:none">'||dlabel||'</a></td></tr></table>';
plain:=intro||chr(10)||p_title||' — '||p_price||chr(10)||dlabel||': '||p_download;
if p_bonus_url is not null and p_bonus_title is not null then
h:=h||'<table width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="padding:24px 0 0"><h2 style="font-family:Georgia,serif;font-size:26px;font-weight:normal;color:#191919">A little extra, on us</h2>';
if p_bonus_cover is not null then h:=h||'<img src="'||public.pp_mail_escape(p_bonus_cover)||'" width="400" height="500" alt="'||public.pp_mail_escape(p_bonus_title)||'" style="display:block;width:100%;max-width:400px;height:auto;border-radius:12px;margin:0 auto">'; end if;
h:=h||'<p style="font-size:17px;line-height:24px;color:#191919">'||public.pp_mail_escape(p_bonus_title)||'</p><table width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td align="center" bgcolor="#191919" style="border-radius:12px"><a href="'||public.pp_mail_escape(p_bonus_url)||'" style="display:block;padding:15px;color:#fff;font-weight:bold;text-decoration:none">Open my gift</a></td></tr></table></td></tr></table>';
plain:=plain||chr(10)||chr(10)||'A little extra, on us'||chr(10)||p_bonus_title||chr(10)||'Open my gift: '||p_bonus_url;
end if;
h:=h||'<p style="font-size:14px;line-height:23px;color:#40343A">Pop &amp; Peel Studio</p><p style="font-size:12px;line-height:18px;color:#59454D">Powered by The Launch Era · <a href="https://thelaunchera.com/pop-and-peel/legal/?lang=en#privacy">Privacy</a> · <a href="https://www.instagram.com/popandpeelstudio/">Instagram</a></p></td></tr></table></td></tr></table></body></html>';
return jsonb_build_object('from','Pop & Peel Studio <hello@thelaunchera.com>','to',jsonb_build_array(p_email),'subject',subject,'text',case when p_test then 'PRIVATE TEST — NO CHARGE'||chr(10)||plain else plain end,'html',h,'reply_to','hello@thelaunchera.com')::text;
end $function$;
