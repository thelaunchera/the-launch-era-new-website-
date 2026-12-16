-- Candidate: apply only after isolated rollback QA and live release approval.
-- No historical order modifications, automatic resend, or release activation.
BEGIN;
CREATE TABLE public.pp_everyday_welcome_cutover (
 singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),
 starts_at timestamptz NOT NULL DEFAULT transaction_timestamp()
);
INSERT INTO public.pp_everyday_welcome_cutover(singleton) VALUES(true);
ALTER TABLE public.pp_everyday_welcome_cutover ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pp_everyday_welcome_cutover FROM PUBLIC,pp_worker,anon,authenticated;
-- Reuse the existing Email Studio settings rows; artwork writes continue to merge logo/hero.
CREATE FUNCTION public.pp_everyday_welcome_settings_set(p_template text,p_expected jsonb,p_copy jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'pg_catalog','pg_temp'
AS $settings$
DECLARE v jsonb; k text; item text;
BEGIN
 IF p_template IS NULL OR p_template NOT IN ('everyday-welcome-en','everyday-welcome-es') OR jsonb_typeof(p_copy) IS DISTINCT FROM 'object' OR (SELECT count(*) FROM jsonb_object_keys(p_copy))<>4 THEN RAISE EXCEPTION 'Invalid template' USING ERRCODE='22023'; END IF;
 FOREACH k IN ARRAY ARRAY['heading','copy','cta','reminder'] LOOP
  item:=p_copy->>k;
  IF jsonb_typeof(p_copy->k) IS DISTINCT FROM 'string' OR length(btrim(coalesce(item,'')))<1 OR length(item)>(CASE k WHEN 'heading' THEN 100 WHEN 'cta' THEN 60 ELSE 600 END) THEN RAISE EXCEPTION 'Invalid text' USING ERRCODE='22023'; END IF;
 END LOOP;
 INSERT INTO public.studio_settings(key,value) VALUES('pp_email_visuals_'||p_template,'{}'::jsonb) ON CONFLICT(key) DO NOTHING;
 SELECT value INTO v FROM public.studio_settings WHERE key='pp_email_visuals_'||p_template FOR UPDATE;
 IF v->'welcome_copy' IS DISTINCT FROM p_expected THEN RAISE EXCEPTION 'Setting changed' USING ERRCODE='40001'; END IF;
 UPDATE public.studio_settings SET value=v||jsonb_build_object('welcome_copy',p_copy) WHERE key='pp_email_visuals_'||p_template;
 RETURN p_copy;
END $settings$;
REVOKE ALL ON FUNCTION public.pp_everyday_welcome_settings_set(text,jsonb,jsonb) FROM PUBLIC,anon,authenticated,pp_worker;
GRANT EXECUTE ON FUNCTION public.pp_everyday_welcome_settings_set(text,jsonb,jsonb) TO pp_worker;

CREATE FUNCTION public.pp_everyday_welcome_copy(p_payload text,p_download text,p_locale text)
RETURNS text LANGUAGE plpgsql STABLE SET search_path TO 'pg_catalog','pg_temp'
AS $welcome$
DECLARE d jsonb; html text; planner text; heading text; copy text; cta text; reminder text; block text; cfg jsonb; template text; logo text; hero text; preview boolean;
BEGIN
 preview:=p_download IS NULL;
 IF NOT preview AND p_download !~ '^https://thelaunchera[.]com/pop-and-peel/download/[?]lang=(en|es)#[A-Za-z0-9_-]{43}$' THEN RETURN p_payload; END IF;
 d:=p_payload::jsonb; html:=d->>'html';
 IF html IS NULL OR position('</h1>' in html)=0 OR position('data-everyday-welcome' in html)>0 OR d->>'text' IS NULL THEN RETURN p_payload; END IF;
 planner:=CASE WHEN preview THEN NULL ELSE 'https://thelaunchera.com/pop-and-peel/planners/everyday/#'||split_part(p_download,'#',2) END;
 IF p_locale='es' THEN
  heading:='Bienvenido a My Everyday'; copy:='Tu agenda, comidas y ejercicios en un solo lugar. Organiza tu semana y personaliza tus colores y tipografías. No necesitas otra cuenta para usar las herramientas integradas.';
  cta:='Abrir My Everyday'; reminder:='Conserva este correo privado. En el mismo dispositivo podrás volver sin introducir un código adicional mientras tu sesión sea válida.';
 ELSE
  heading:='Welcome to My Everyday'; copy:='Your planner, meals and workouts in one place. Plan your week and customize your colors and fonts. No separate account is needed for the integrated tools.';
  cta:='Open My Everyday'; reminder:='Keep this email private. On the same device, you can return without another code while your secure session remains valid.';
 END IF;
 template:='everyday-welcome-'||CASE WHEN p_locale='es' THEN 'es' ELSE 'en' END;
 cfg:=public.pp_email_visuals_get(template);
 heading:=coalesce(cfg->'welcome_copy'->>'heading',heading);
 copy:=coalesce(cfg->'welcome_copy'->>'copy',copy);
 cta:=coalesce(cfg->'welcome_copy'->>'cta',cta);
 reminder:=coalesce(cfg->'welcome_copy'->>'reminder',reminder);
 logo:='https://downloads.thelaunchera.com/email-visuals/'||CASE WHEN cfg->>'logo' ~ '^[a-f0-9]{64}$' THEN 'file/'||(cfg->>'logo')||'.png' ELSE template||'/logo?v=20261212' END;
 hero:='https://downloads.thelaunchera.com/email-visuals/'||CASE WHEN cfg->>'hero' ~ '^[a-f0-9]{64}$' THEN 'file/'||(cfg->>'hero')||'.png' ELSE template||'/hero?v=20261212' END;
 block:='<table data-everyday-welcome="1" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#FAF8F3" style="border:1px solid #ded6cb;border-radius:14px;margin:16px 0"><tr><td style="padding:20px;color:#261a13"><img src="'||logo||'" width="150" alt="Pop &amp; Peel Studio" style="display:block;max-width:100%;height:auto;margin:0 auto 16px"><h2 style="font:normal 26px Georgia,serif;margin:0 0 12px">'||public.pp_mail_escape(heading)||'</h2><img src="'||hero||'" width="480" alt="" style="display:block;width:100%;max-width:480px;height:auto;margin:12px auto"><p style="font:15px/1.6 Arial,sans-serif">'||public.pp_mail_escape(copy)||'</p><table width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td align="center" bgcolor="#261a13" style="border-radius:10px">'||CASE WHEN preview THEN '<span style="display:block;padding:15px;color:#fff;font:bold 15px Arial,sans-serif">'||public.pp_mail_escape(cta)||'</span>' ELSE '<a href="'||planner||'" style="display:block;padding:15px;color:#fff;font:bold 15px Arial,sans-serif;text-decoration:none">'||public.pp_mail_escape(cta)||'</a>' END||'</td></tr></table><p style="font:13px/1.5 Arial,sans-serif">'||public.pp_mail_escape(reminder)||'</p></td></tr></table>';
 html:=replace(html,'</h1>','</h1>'||block);
 RETURN jsonb_set(jsonb_set(d,'{html}',to_jsonb(html)),'{text}',to_jsonb(heading||chr(10)||copy||chr(10)||cta||': '||coalesce(planner,'')||chr(10)||reminder||chr(10)||chr(10)||(d->>'text')))::text;
EXCEPTION WHEN invalid_text_representation THEN RETURN p_payload;
END $welcome$;
REVOKE ALL ON FUNCTION public.pp_everyday_welcome_copy(text,text,text) FROM PUBLIC,pp_worker,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.pp_everyday_welcome_copy(text,text,text) TO pp_worker;
CREATE OR REPLACE FUNCTION public.pp_verified_order_delivery_email(p_order uuid, p_email text, p_access_token text)
 RETURNS TABLE(order_id uuid, checkout_email text, delivery_locale text, email_payload text)
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare a record; b jsonb; names text; thumb text; cover text; download text; payload text;
begin
if p_access_token is null or p_access_token !~ '^[A-Za-z0-9_-]{43}$' or p_email is null or length(p_email)>254 then return; end if;
select o.id,o.total_cents,c.checkout_email,c.delivery_locale into a from public.orders o join public.shop_checkout_attempts c on c.order_id=o.id
where o.id=p_order and o.status in ('paid','fulfilled') and o.is_test=false and c.checkout_email=p_email and c.payment_confirmed_at is not null and c.access_revoked_at is null and c.access_token_hash=encode(extensions.digest(convert_to(p_access_token,'UTF8'),'sha256'),'hex');
if not found then return; end if;
b:=public.pp_assign_purchase_bonus(p_order);
if b is not null and b->>'resource_key' in ('editorial-carousel-covers','matcha-carousels','carousel-sticker-bundle') then cover:='https://raw.githubusercontent.com/thelaunchera/the-launch-era-new-website-/f7a49ba06ca061d51189c61c8a5afb8d15090a51/public/pop-and-peel/assets/pp-bonus-'||(b->>'resource_key')||'.png'; end if;
select string_agg(i.product_name,', ' order by i.id) into names from public.order_items i where i.order_id=p_order;
if names is null then select string_agg(s.title,', ' order by s.public_id) into names from public.shop_order_assets s where s.order_id=p_order; end if;
select 'https://ulmjngflopipcradglno.supabase.co/functions/v1/pop-peel-preview/'||s.public_id||'?size=thumb&v=4' into thumb from public.shop_order_assets s where s.order_id=p_order and s.public_id ~ '^[a-z0-9][a-z0-9_-]{0,160}$' order by s.public_id limit 1;
download:='https://thelaunchera.com/pop-and-peel/download/?lang='||case when a.delivery_locale='es' then 'es' else 'en' end||'#'||p_access_token;
payload:=public.pp_render_purchase_email(a.checkout_email,coalesce(a.delivery_locale,'en'),download,coalesce(names,case when a.delivery_locale='es' then 'Tu pedido digital' else 'Your digital order' end),'$'||to_char(a.total_cents::numeric/100,'FM999999990.00'),thumb,b->>'title',b->>'delivery_url',cover,false);
-- The immutable version snapshot and cutover timestamp exclude all earlier orders and retries.
if exists(select 1 from public.pp_planner_order_versions v join public.pp_everyday_welcome_cutover w on w.singleton
 where v.order_id=p_order and v.edition='everyday' and v.version='2027.1' and v.created_at>=w.starts_at) then
 payload:=public.pp_everyday_welcome_copy(payload,download,coalesce(a.delivery_locale,'en'));
end if;
return query select a.id,a.checkout_email,coalesce(a.delivery_locale,'en'),payload;
end $function$;

COMMIT;
