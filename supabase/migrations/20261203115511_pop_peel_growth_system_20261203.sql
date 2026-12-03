-- Pop & Peel growth system: resource-aware consent enrollment and purchase event repair
-- Additive and idempotent. No historical freebie requests are enrolled or emailed.

ALTER TABLE public.pp_creative_freebie_delivery_attempts
  ADD COLUMN IF NOT EXISTS marketing_consent boolean NOT NULL DEFAULT false;

ALTER TABLE public.pp_analytics_events
  DROP CONSTRAINT IF EXISTS pp_analytics_events_event_name_check;
ALTER TABLE public.pp_analytics_events
  ADD CONSTRAINT pp_analytics_events_event_name_check
  CHECK (event_name = ANY (ARRAY[
    'page_view','view_item','add_to_cart','remove_from_cart','begin_checkout',
    'freebie_requested','select_category','game_opened','game_clue_found',
    'game_completed','purchase'
  ]));

ALTER TABLE public.pp_analytics_events
  DROP CONSTRAINT IF EXISTS pp_analytics_events_entity_type_check;
ALTER TABLE public.pp_analytics_events
  ADD CONSTRAINT pp_analytics_events_entity_type_check
  CHECK (entity_type IS NULL OR entity_type = ANY (ARRAY[
    'sticker','pack','category','product','card','planner','game','order'
  ]));

-- The signed Stripe webhook may receive more than one successful event for an order.
-- Enforce one purchase event per order, independent of Stripe event ID.
CREATE UNIQUE INDEX IF NOT EXISTS pp_analytics_events_one_purchase_per_order_uidx
  ON public.pp_analytics_events (order_id)
  WHERE event_name = 'purchase' AND order_id IS NOT NULL;

-- Recover historic, verified, non-test purchases as non-visitor/unclassified when
-- attribution was not recorded. This does not change orders or daily archives.
INSERT INTO public.pp_analytics_events (
  event_id, session_id, visitor_id, traffic_class, event_name, page_path,
  referrer_host, utm_source, utm_medium, utm_campaign, device_category,
  language, entity_type, entity_id, order_id, event_value_cents,
  source_event_id, created_at
)
SELECT
  gen_random_uuid(),
  COALESCE(a.analytics_session_id, gen_random_uuid()),
  a.analytics_visitor_id,
  CASE
    WHEN a.analytics_traffic_class IN ('visitor','internal','test','bot') THEN a.analytics_traffic_class
    ELSE 'unclassified'
  END,
  'purchase',
  '/pop-and-peel/thank-you/',
  a.analytics_referrer_host,
  a.analytics_utm_source,
  a.analytics_utm_medium,
  a.analytics_utm_campaign,
  COALESCE(a.analytics_device_category,'unknown'),
  CASE WHEN a.analytics_language IN ('en','es') THEN a.analytics_language ELSE NULL END,
  'order',
  o.id::text,
  o.id,
  o.total_cents,
  'purchase:backfill:' || o.id::text,
  a.payment_confirmed_at
FROM public.orders o
JOIN public.shop_checkout_attempts a ON a.order_id=o.id
WHERE o.status IN ('paid','fulfilled')
  AND o.is_test=false
  AND a.payment_confirmed_at IS NOT NULL
  AND a.stripe_session_id IS NOT NULL
ON CONFLICT (order_id) WHERE event_name='purchase' AND order_id IS NOT NULL
DO NOTHING;

-- Preserve a newly selected marketing-consent checkbox when the same visitor
-- requests an already-known resource again. No enrollment happens here.
CREATE OR REPLACE FUNCTION public.pp_claim_creative_freebie_v2(
  p_product text,
  p_language text,
  p_email text,
  p_consent boolean,
  p_fingerprint text
) RETURNS jsonb
LANGUAGE plpgsql
SET search_path TO ''
AS $function$
declare
  r public.pp_creative_freebie_resources%rowtype;
  q public.pp_creative_freebie_requests%rowtype;
  a public.pp_creative_freebie_delivery_attempts%rowtype;
  attempt_id uuid;
  catalog_size integer;
  retry_seconds integer;
  since_last integer;
begin
  if p_product is null or p_product !~ '^[a-z0-9][a-z0-9-]{0,79}$'
     or p_language is null or p_language not in ('en','es')
     or p_email is null or length(p_email)>254
     or p_email<>lower(trim(p_email))
     or p_email !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'
     or p_fingerprint is null or p_fingerprint !~ '^[0-9a-f]{64}$' then
    return jsonb_build_object('status','invalid');
  end if;
  select * into r
    from public.pp_creative_freebie_resources
    where product=p_product and language=p_language and published
      and not archived and access_verified and rights_verified
      and cover_url is not null and email_template_id is not null;
  if not found then return jsonb_build_object('status','unavailable'); end if;
  perform pg_catalog.pg_advisory_xact_lock(160329,42);
  select count(*) into catalog_size
    from public.pp_creative_freebie_resources
    where published and not archived and access_verified and rights_verified;
  select * into q
    from public.pp_creative_freebie_requests
    where product=p_product and language=p_language and email=p_email;
  if found then
    update public.pp_creative_freebie_requests req
      set marketing_consent=coalesce(req.marketing_consent,false) or coalesce(p_consent,false),
          updated_at=now()
      where req.id=q.id
      returning req.* into q;
    select * into a
      from public.pp_creative_freebie_delivery_attempts
      where request_id=q.id
      order by attempted_at desc limit 1;
    if found then
      retry_seconds:=case
        when a.status in ('unknown','processing','queued') then 900
        when a.status='bounced' then 86400
        else 120
      end;
      since_last:=greatest(0,floor(extract(epoch from (now()-a.attempted_at)))::integer);
      if since_last<retry_seconds then
        return jsonb_build_object('status','cooldown','retry_after',retry_seconds-since_last);
      end if;
    end if;
    if (select count(*) from public.pp_creative_freebie_delivery_attempts
        where request_id=q.id and attempted_at>now()-interval '1 hour')>=3
       or (select count(*) from public.pp_creative_freebie_delivery_attempts
           where request_id=q.id and attempted_at>now()-interval '24 hours')>=6 then
      return jsonb_build_object('status','limited','retry_after',3600);
    end if;
  end if;
  if (select count(*) from public.pp_creative_freebie_delivery_attempts
      where attempted_at>now()-interval '1 hour')>=greatest(300,catalog_size+30)
     or (select count(*) from public.pp_creative_freebie_delivery_attempts
         where request_fingerprint=p_fingerprint and attempted_at>now()-interval '1 hour')>=greatest(30,catalog_size+10)
     or (select count(*) from public.pp_creative_freebie_delivery_attempts d
         join public.pp_creative_freebie_requests s on s.id=d.request_id
         where s.email=p_email and d.attempted_at>now()-interval '1 hour')>=greatest(20,catalog_size+5) then
    return jsonb_build_object('status','limited','retry_after',3600);
  end if;
  if q.id is null then
    insert into public.pp_creative_freebie_requests(
      product,language,email,marketing_consent,request_fingerprint,delivery_status
    ) values (
      p_product,p_language,p_email,coalesce(p_consent,false),p_fingerprint,'processing'
    ) returning * into q;
  end if;
  insert into public.pp_creative_freebie_delivery_attempts(
    request_id,request_fingerprint,status,marketing_consent
  ) values(q.id,p_fingerprint,'processing',coalesce(p_consent,false)) returning id into attempt_id;
  return jsonb_build_object(
    'status','claimed','id',attempt_id,'source_url',r.source_url,
    'cover_url',r.cover_url,'email_template_id',r.email_template_id,'title',r.title
  );
end
$function$;

CREATE OR REPLACE FUNCTION pop_peel_private.enroll_creative_freebie_optin()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path TO ''
AS $function$
DECLARE
  v_subscriber_id uuid;
  v_was_unsubscribed boolean := false;
  v_has_confirmation boolean := false;
  v_current_consent boolean := false;
BEGIN
  IF NEW.delivery_status <> 'accepted' THEN
    RETURN NEW;
  END IF;

  SELECT COALESCE((
    SELECT a.marketing_consent
    FROM public.pp_creative_freebie_delivery_attempts a
    WHERE a.request_id=NEW.id AND a.status='accepted'
    ORDER BY a.attempted_at DESC LIMIT 1
  ),false) INTO v_current_consent;
  IF NOT v_current_consent THEN
    RETURN NEW;
  END IF;

  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('pp-creative-optin:' || lower(trim(NEW.email)),0)
  );

  SELECT id, (unsubscribed_at IS NOT NULL)
    INTO v_subscriber_id, v_was_unsubscribed
  FROM public.shop_subscribers
  WHERE lower(trim(email))=lower(trim(NEW.email))
  FOR UPDATE;

  IF NOT FOUND THEN
    INSERT INTO public.shop_subscribers(email,language,consent_at,source)
    VALUES (lower(trim(NEW.email)),NEW.language,now(),'creative-freebie')
    ON CONFLICT (email) DO NOTHING
    RETURNING id INTO v_subscriber_id;

    IF v_subscriber_id IS NULL THEN
      SELECT id, (unsubscribed_at IS NOT NULL)
        INTO v_subscriber_id, v_was_unsubscribed
      FROM public.shop_subscribers
      WHERE lower(trim(email))=lower(trim(NEW.email))
      FOR UPDATE;
    END IF;
  END IF;

  IF v_was_unsubscribed THEN
    UPDATE public.shop_subscribers
      SET language=NEW.language, consent_at=now(), unsubscribed_at=NULL,
          source='creative-freebie'
      WHERE id=v_subscriber_id;

    UPDATE public.shop_email_jobs
      SET status='queued',
          due_at=CASE step
            WHEN 'confirm' THEN now()
            WHEN 'day1' THEN now()+interval '1 day'
            WHEN 'day3' THEN now()+interval '3 days'
            WHEN 'day6' THEN now()+interval '6 days'
            WHEN 'day10' THEN now()+interval '10 days'
          END,
          provider_id=NULL, sent_at=NULL, reason=NULL
      WHERE subscriber_id=v_subscriber_id;
  ELSE
    SELECT EXISTS (
      SELECT 1 FROM public.shop_email_jobs
      WHERE subscriber_id=v_subscriber_id AND step='confirm'
    ) INTO v_has_confirmation;

    UPDATE public.shop_subscribers
      SET language=NEW.language,
          source=CASE WHEN v_has_confirmation THEN source ELSE 'creative-freebie' END
      WHERE id=v_subscriber_id;
  END IF;

  INSERT INTO public.shop_email_jobs(subscriber_id,step,due_at,status)
  VALUES (v_subscriber_id,'confirm',now(),'queued')
  ON CONFLICT (subscriber_id,step) DO NOTHING;

  RETURN NEW;
END;
$function$;

GRANT USAGE ON SCHEMA pop_peel_private TO service_role;
REVOKE ALL ON FUNCTION pop_peel_private.enroll_creative_freebie_optin() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION pop_peel_private.enroll_creative_freebie_optin() TO service_role;

DROP TRIGGER IF EXISTS pp_enroll_creative_freebie_optin ON public.pp_creative_freebie_requests;
CREATE TRIGGER pp_enroll_creative_freebie_optin
AFTER UPDATE OF delivery_status ON public.pp_creative_freebie_requests
FOR EACH ROW
EXECUTE FUNCTION pop_peel_private.enroll_creative_freebie_optin();

-- Generic bilingual sequence for Canva, Notion, 90s, and future creative freebies.
-- Existing starter-freebie templates are intentionally left unchanged.
INSERT INTO public.studio_settings(key,value) VALUES
('pop_peel_creative_email_draft_0_en', jsonb_build_object(
  'subject','A little creative something, just for you',
  'preheader','Thanks for picking up a freebie from Pop & Peel.',
  'body',E'Hey there!\n\nThanks for choosing one of our little creative freebies. I hope it gives you a fresh idea, a useful shortcut or simply a fun moment to make something your own.\n\nPop & Peel is a small creative corner for stickers, digital finds and playful projects. Whenever you feel like exploring, there is always something new to discover.\n\nHappy creating,\nThe Pop & Peel team',
  'cta','Explore the studio'
)),
('pop_peel_creative_email_draft_0_es', jsonb_build_object(
  'subject','Un detallito creativo para ti',
  'preheader','Gracias por elegir un recurso gratuito de Pop & Peel.',
  'body',E'¡Hola!\n\nGracias por elegir uno de nuestros recursos creativos gratuitos. Ojalá te regale una idea nueva, un atajo útil o simplemente un ratito divertido para crear algo a tu manera.\n\nPop & Peel es un pequeño rincón creativo con stickers, recursos digitales y proyectos para jugar con las ideas. Cuando te apetezca explorar, siempre habrá algo nuevo por descubrir.\n\n¡Que disfrutes creando!\nEl equipo de Pop & Peel',
  'cta','Explorar el estudio'
)),
('pop_peel_creative_email_draft_1_en', jsonb_build_object(
  'subject','A few ways to make your digital finds useful',
  'preheader','A small idea to get more from your freebie.',
  'body',E'Hey there!\n\nYour new digital freebie does not have to stay tucked away in a downloads folder. Try adding one small piece to a planner, a project, a mood board or a page you are already working on.\n\nKeep it simple: start with one idea, make it yours and see where it takes you.\n\nHappy creating,\nThe Pop & Peel team',
  'cta','Explore creative collections'
)),
('pop_peel_creative_email_draft_1_es', jsonb_build_object(
  'subject','Ideas sencillas para aprovechar tu recurso digital',
  'preheader','Una pequeña idea para sacarle partido a tu regalito.',
  'body',E'¡Hola!\n\nTu recurso digital no tiene por qué quedarse guardado en la carpeta de descargas. Prueba a incorporar una pequeña parte en tu agenda, un proyecto, un moodboard o una página en la que ya estés trabajando.\n\nSin complicarte: empieza con una idea, hazla tuya y mira adónde te lleva.\n\n¡Que disfrutes creando!\nEl equipo de Pop & Peel',
  'cta','Explorar colecciones creativas'
)),
('pop_peel_creative_email_draft_3_en', jsonb_build_object(
  'subject','A little mix can change the whole page',
  'preheader','Try combining ideas instead of choosing just one.',
  'body',E'Some days call for something useful. Others call for something colorful, playful or completely unexpected.\n\nThat is the fun of a creative space: you can mix a planner, a sticker, a favorite color or a tiny detail until it feels like yours.\n\nStart with whatever catches your eye and make a little mix of your own.\n\nHappy picking,\nThe Pop & Peel team',
  'cta','Browse the collections'
)),
('pop_peel_creative_email_draft_3_es', jsonb_build_object(
  'subject','Una pequeña mezcla puede cambiarlo todo',
  'preheader','Combina ideas en lugar de elegir una sola.',
  'body',E'Hay días en los que apetece algo práctico. Otros piden color, juego o un detalle inesperado.\n\nEsa es la gracia de tener un espacio creativo: puedes combinar una agenda, un sticker, tu color favorito o un pequeño detalle hasta que todo se sienta muy tuyo.\n\nEmpieza por lo que te llame la atención y crea tu propia mezcla.\n\n¡A disfrutar!\nEl equipo de Pop & Peel',
  'cta','Ver las colecciones'
)),
('pop_peel_creative_email_draft_6_en', jsonb_build_object(
  'subject','Make a little room for a creative moment',
  'preheader','A small routine can make room for new ideas.',
  'body',E'You do not need a big plan to make something. A few minutes, one open page and a detail you love can be enough.\n\nTry setting aside a small creative moment this week. Save an idea, organize a page, play with a color or make something just because you feel like it.\n\nA little space can go a long way.\n\nThe Pop & Peel team',
  'cta','Find your next little idea'
)),
('pop_peel_creative_email_draft_6_es', jsonb_build_object(
  'subject','Hazle un huequito a tu momento creativo',
  'preheader','Una pequeña rutina puede abrir espacio a nuevas ideas.',
  'body',E'No necesitas un gran plan para crear algo. Unos minutos, una página abierta y un detalle que te guste pueden ser suficientes.\n\nEsta semana, reserva un ratito para ti: guarda una idea, organiza una página, juega con un color o crea algo simplemente porque te apetece.\n\nUn poquito de espacio puede hacer mucho.\n\nEl equipo de Pop & Peel',
  'cta','Buscar una nueva idea'
)),
('pop_peel_creative_email_draft_10_en', jsonb_build_object(
  'subject','What would you like us to make next?',
  'preheader','Your ideas help shape what comes to Pop & Peel.',
  'body',E'We have been adding little creative things to the studio, and I would love to know what you would actually enjoy using.\n\nMore sticker themes? Planner pages? Printable details? A new game or card experience? Just reply and tell us. Your ideas help us decide what to create next.\n\nThanks for being here,\nThe Pop & Peel team',
  'cta','Explore what is new'
)),
('pop_peel_creative_email_draft_10_es', jsonb_build_object(
  'subject','¿Qué te gustaría que creáramos después?',
  'preheader','Tus ideas nos ayudan a decidir qué llega a Pop & Peel.',
  'body',E'Hemos ido añadiendo pequeños recursos creativos al estudio y me encantaría saber cuáles te gustaría usar de verdad.\n\n¿Más temas de stickers? ¿Páginas para agendas? ¿Detalles imprimibles? ¿Un juego o una experiencia nueva de tarjetas? Responde a este correo y cuéntanos. Tus ideas nos ayudan a decidir qué crear después.\n\nGracias por estar aquí,\nEl equipo de Pop & Peel',
  'cta','Descubrir lo nuevo'
))
ON CONFLICT (key) DO NOTHING;
