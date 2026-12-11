-- Candidate only: no automatic grants, no customer data, no production application.
-- Text/task persistence only; graphics fail closed until server asset authorization is implemented.
BEGIN;
CREATE TABLE public.pp_planner_engine_grants (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 order_id uuid NOT NULL,
 edition text NOT NULL CHECK (edition IN ('everyday','wellness','creative','money')),
 version text NOT NULL CHECK (version='2027.1'),
 granted_at timestamptz NOT NULL DEFAULT now(),
 revoked_at timestamptz,
 UNIQUE (order_id,edition,version),
 FOREIGN KEY (order_id,edition) REFERENCES public.shop_order_planners(order_id,edition) ON DELETE CASCADE
);

CREATE TABLE public.pp_planner_engine_instances (
 grant_id uuid PRIMARY KEY REFERENCES public.pp_planner_engine_grants(id) ON DELETE CASCADE,
 revision bigint NOT NULL CHECK (revision BETWEEN 1 AND 9007199254740991),
 payload jsonb NOT NULL CHECK (jsonb_typeof(payload)='object' AND octet_length(payload::text)<=524288),
 updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.pp_planner_engine_grants ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.pp_planner_engine_instances ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.pp_planner_engine_grants,public.pp_planner_engine_instances FROM PUBLIC,pp_worker;

CREATE FUNCTION public.pp_planner_engine_authorized_grant(p_token text,p_edition text,p_version text)
 RETURNS uuid LANGUAGE plpgsql VOLATILE SET search_path TO 'pg_catalog','pg_temp' AS $fn$
 DECLARE v_id uuid;
 BEGIN
 IF p_token IS NULL OR p_token !~ '^[A-Za-z0-9_-]{43}$' OR p_edition IS NULL
 OR p_edition NOT IN ('everyday','wellness','creative','money') OR p_version IS DISTINCT FROM '2027.1' THEN RETURN NULL; END IF;
 SELECT g.id INTO v_id FROM public.pp_planner_engine_grants g
 JOIN public.orders o ON o.id=g.order_id
 JOIN public.shop_checkout_attempts a ON a.order_id=o.id
 JOIN public.shop_order_planners p ON p.order_id=o.id AND p.edition=g.edition
 WHERE o.is_test=false AND o.status IN ('paid','fulfilled')
 AND a.payment_confirmed_at IS NOT NULL AND a.access_revoked_at IS NULL
 AND a.access_token_hash=encode(extensions.digest(convert_to(p_token,'UTF8'),'sha256'),'hex')
 AND p.format='full' AND g.edition=p_edition AND g.version=p_version AND g.revoked_at IS NULL
 FOR SHARE OF g,o,a,p;
 RETURN v_id;
 END $fn$;

CREATE FUNCTION public.pp_planner_engine_valid_payload(p_payload jsonb)
 RETURNS boolean LANGUAGE plpgsql IMMUTABLE SET search_path TO 'pg_catalog','pg_temp' AS $fn$
 DECLARE prefs jsonb; pages jsonb; pg record; item jsonb; task_ids text[]; task_id text; d date; v text;
 BEGIN
 IF jsonb_typeof(p_payload) IS DISTINCT FROM 'object' OR octet_length(p_payload::text)>524288 THEN RETURN false; END IF;
 IF NOT (p_payload ?& ARRAY['preferences','pages']) OR p_payload-ARRAY['preferences','pages']<>'{}'::jsonb THEN RETURN false; END IF;
 prefs:=p_payload->'preferences'; pages:=p_payload->'pages';
 IF jsonb_typeof(prefs) IS DISTINCT FROM 'object' OR jsonb_typeof(pages) IS DISTINCT FROM 'object' THEN RETURN false; END IF;
 IF NOT (prefs ?& ARRAY['theme','cover','language','weekStart']) OR prefs-ARRAY['theme','cover','language','weekStart']<>'{}'::jsonb
 OR jsonb_typeof(prefs->'theme') IS DISTINCT FROM 'string' OR prefs->>'theme' NOT IN ('light','dark')
 OR jsonb_typeof(prefs->'cover') IS DISTINCT FROM 'string' OR prefs->>'cover' NOT IN ('linen','stripe','gingham','dot','ribbon','classic')
 OR jsonb_typeof(prefs->'language') IS DISTINCT FROM 'string' OR prefs->>'language' NOT IN ('en','es')
 OR jsonb_typeof(prefs->'weekStart') IS DISTINCT FROM 'number' OR prefs->>'weekStart' NOT IN ('0','1') THEN RETURN false; END IF;
 IF (SELECT count(*) FROM jsonb_object_keys(pages))>600 THEN RETURN false; END IF;
 FOR pg IN SELECT * FROM jsonb_each(pages) LOOP
   IF pg.key='year:2027' OR pg.key ~ '^month:2027-(0[1-9]|1[0-2])$' THEN NULL;
   ELSIF pg.key ~ '^(day|week):[0-9]{4}-[0-9]{2}-[0-9]{2}$' THEN
     v:=split_part(pg.key,':',2);
     BEGIN d:=make_date(substring(v,1,4)::integer,substring(v,6,2)::integer,substring(v,9,2)::integer);
     EXCEPTION WHEN datetime_field_overflow OR invalid_datetime_format THEN RETURN false; END;
     IF pg.key LIKE 'day:%' AND (d<DATE '2027-01-01' OR d>DATE '2027-12-31') THEN RETURN false; END IF;
     IF pg.key LIKE 'week:%' AND (extract(isodow FROM d)<>1 OR d<DATE '2026-12-28' OR d>DATE '2027-12-27') THEN RETURN false; END IF;
   ELSIF pg.key ~ '^notes:[A-Za-z0-9][A-Za-z0-9_-]{0,79}$' AND split_part(pg.key,':',2) NOT IN ('__proto__','constructor','prototype') THEN NULL;
   ELSE RETURN false; END IF;
   IF jsonb_typeof(pg.value) IS DISTINCT FROM 'object' OR NOT (pg.value ?& ARRAY['text','tasks','elements'])
   OR pg.value-ARRAY['text','tasks','elements']<>'{}'::jsonb
   OR jsonb_typeof(pg.value->'text') IS DISTINCT FROM 'string' OR length(pg.value->>'text')>20000
   OR jsonb_typeof(pg.value->'tasks') IS DISTINCT FROM 'array' OR pg.value->'elements' IS DISTINCT FROM '[]'::jsonb THEN RETURN false; END IF;
   IF jsonb_array_length(pg.value->'tasks')>100 THEN RETURN false; END IF;
   task_ids:=ARRAY[]::text[];
   FOR item IN SELECT value FROM jsonb_array_elements(pg.value->'tasks') LOOP
     IF jsonb_typeof(item) IS DISTINCT FROM 'object' OR NOT (item ?& ARRAY['id','text','done']) OR item-ARRAY['id','text','done']<>'{}'::jsonb
     OR jsonb_typeof(item->'id') IS DISTINCT FROM 'string' OR item->>'id' !~ '^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$'
     OR item->>'id' IN ('__proto__','constructor','prototype') OR jsonb_typeof(item->'text') IS DISTINCT FROM 'string'
     OR length(item->>'text')>500 OR jsonb_typeof(item->'done') IS DISTINCT FROM 'boolean' THEN RETURN false; END IF;
     task_id:=item->>'id'; IF task_id=ANY(task_ids) THEN RETURN false; END IF; task_ids:=array_append(task_ids,task_id);
   END LOOP;
 END LOOP;
 RETURN true;
 END $fn$;

CREATE FUNCTION public.pp_planner_engine_read(p_token text,p_edition text,p_version text)
 RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path TO 'pg_catalog','pg_temp' AS $fn$
 DECLARE v_id uuid; v_revision bigint; v_payload jsonb;
 BEGIN
 v_id:=public.pp_planner_engine_authorized_grant(p_token,p_edition,p_version);
 IF v_id IS NULL THEN RETURN NULL; END IF;
 SELECT revision,payload INTO v_revision,v_payload FROM public.pp_planner_engine_instances WHERE grant_id=v_id;
 RETURN jsonb_build_object('instance_id',v_id,'edition',p_edition,'version',p_version,'revision',coalesce(v_revision,0),'payload',v_payload);
 END $fn$;

CREATE FUNCTION public.pp_planner_engine_save(p_token text,p_edition text,p_version text,p_instance_id uuid,p_expected_revision bigint,p_payload jsonb)
 RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path TO 'pg_catalog','pg_temp' AS $fn$
 DECLARE v_id uuid; v_revision bigint;
 BEGIN
 v_id:=public.pp_planner_engine_authorized_grant(p_token,p_edition,p_version);
 IF v_id IS NULL OR p_instance_id IS DISTINCT FROM v_id THEN RETURN NULL; END IF;
 IF p_expected_revision IS NULL OR p_expected_revision<0 OR p_expected_revision>=9007199254740991
 OR NOT public.pp_planner_engine_valid_payload(p_payload) THEN RETURN jsonb_build_object('status','invalid_payload'); END IF;
 IF p_expected_revision=0 THEN
   INSERT INTO public.pp_planner_engine_instances(grant_id,revision,payload) VALUES(v_id,1,p_payload)
   ON CONFLICT(grant_id) DO NOTHING RETURNING revision INTO v_revision;
 ELSE
   UPDATE public.pp_planner_engine_instances SET revision=revision+1,payload=p_payload,updated_at=now()
   WHERE grant_id=v_id AND revision=p_expected_revision RETURNING revision INTO v_revision;
 END IF;
 IF v_revision IS NOT NULL THEN RETURN jsonb_build_object('status','saved','revision',v_revision); END IF;
 SELECT revision INTO v_revision FROM public.pp_planner_engine_instances WHERE grant_id=v_id;
 RETURN jsonb_build_object('status','conflict','revision',coalesce(v_revision,0));
 END $fn$;

REVOKE ALL ON FUNCTION public.pp_planner_engine_authorized_grant(text,text,text),public.pp_planner_engine_valid_payload(jsonb),public.pp_planner_engine_read(text,text,text),public.pp_planner_engine_save(text,text,text,uuid,bigint,jsonb) FROM PUBLIC,pp_worker;

GRANT EXECUTE ON FUNCTION public.pp_planner_engine_read(text,text,text),public.pp_planner_engine_save(text,text,text,uuid,bigint,jsonb) TO pp_worker;
COMMIT;
