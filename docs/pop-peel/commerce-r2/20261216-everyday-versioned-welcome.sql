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
CREATE FUNCTION public.pp_everyday_welcome_copy(p_payload text,p_download text,p_locale text)
RETURNS text LANGUAGE plpgsql IMMUTABLE SET search_path TO 'pg_catalog','pg_temp'
AS $welcome$
DECLARE d jsonb; html text; planner text; heading text; copy text; cta text; reminder text; block text;
BEGIN
 IF p_download !~ '^https://thelaunchera[.]com/pop-and-peel/download/[?]lang=(en|es)#[A-Za-z0-9_-]{43}$' THEN RETURN p_payload; END IF;
 d:=p_payload::jsonb; html:=d->>'html';
 IF html IS NULL OR position('</h1>' in html)=0 OR position('data-everyday-welcome' in html)>0 OR d->>'text' IS NULL THEN RETURN p_payload; END IF;
 planner:='https://thelaunchera.com/pop-and-peel/planners/everyday/#'||split_part(p_download,'#',2);
 IF p_locale='es' THEN
  heading:='Bienvenido a My Everyday'; copy:='Tu agenda, comidas y ejercicios en un solo lugar. Organiza tu semana y personaliza tus colores y tipografías. No necesitas otra cuenta para usar las herramientas integradas.';
  cta:='Abrir My Everyday'; reminder:='Conserva este correo privado. En el mismo dispositivo podrás volver sin introducir un código adicional mientras tu sesión sea válida.';
 ELSE
  heading:='Welcome to My Everyday'; copy:='Your planner, meals and workouts in one place. Plan your week and customize your colors and fonts. No separate account is needed for the integrated tools.';
  cta:='Open My Everyday'; reminder:='Keep this email private. On the same device, you can return without another code while your secure session remains valid.';
 END IF;
 block:='<table data-everyday-welcome="1" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#FAF8F3" style="border:1px solid #ded6cb;border-radius:14px;margin:16px 0"><tr><td style="padding:20px;color:#261a13"><h2 style="font:normal 26px Georgia,serif;margin:0 0 12px">'||heading||'</h2><p style="font:15px/1.6 Arial,sans-serif">'||copy||'</p><table width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td align="center" bgcolor="#261a13" style="border-radius:10px"><a href="'||planner||'" style="display:block;padding:15px;color:#fff;font:bold 15px Arial,sans-serif;text-decoration:none">'||cta||'</a></td></tr></table><p style="font:13px/1.5 Arial,sans-serif">'||reminder||'</p></td></tr></table>';
 html:=replace(html,'</h1>','</h1>'||block);
 RETURN jsonb_set(jsonb_set(d,'{html}',to_jsonb(html)),'{text}',to_jsonb(heading||chr(10)||copy||chr(10)||cta||': '||planner||chr(10)||reminder||chr(10)||chr(10)||(d->>'text')))::text;
EXCEPTION WHEN invalid_text_representation THEN RETURN p_payload;
END $welcome$;
REVOKE ALL ON FUNCTION public.pp_everyday_welcome_copy(text,text,text) FROM PUBLIC,pp_worker,anon,authenticated;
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
