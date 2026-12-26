CREATE OR REPLACE FUNCTION public.pp_studio_metricool_approve(p_subject uuid, p_payload jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE actor uuid; q public.pp_metricool_approval_queue%ROWTYPE; source text:=p_payload->>'source_url'; title text:=p_payload->>'title'; caption text:=p_payload->>'caption'; asset text:=p_payload->>'asset_url'; fmt text:=p_payload->>'format'; lang text:=p_payload->>'language'; scheduled date;
BEGIN
IF public.pp_studio_neon_admin_allowed(p_subject) IS DISTINCT FROM true THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
IF jsonb_typeof(p_payload) IS DISTINCT FROM 'object' OR source IS NULL OR source !~ '^https://[^[:space:]]+$' OR length(source)>2048 OR title IS NULL OR length(btrim(title)) NOT BETWEEN 1 AND 500 OR caption IS NULL OR length(btrim(caption)) NOT BETWEEN 1 AND 10000 OR asset IS NULL OR asset !~ '^https://[^[:space:]]+$' OR length(asset)>2048 OR fmt IS NULL OR length(btrim(fmt)) NOT BETWEEN 1 AND 100 OR length(coalesce(lang,''))>100 OR coalesce(p_payload->>'scheduled_date','') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' THEN RAISE EXCEPTION 'invalid_approval' USING ERRCODE='22023'; END IF;
scheduled:=(p_payload->>'scheduled_date')::date;
SELECT u.id INTO STRICT actor FROM neon_auth."user" n JOIN auth.users u ON lower(btrim(n.email))=lower(btrim(u.email)) JOIN public.studio_admins a ON a.user_id=u.id WHERE n.id=p_subject AND u.email_confirmed_at IS NOT NULL AND u.deleted_at IS NULL AND (u.banned_until IS NULL OR u.banned_until<=now()) AND u.is_anonymous=false;
INSERT INTO public.pp_metricool_approval_queue(brand_key,source_url,title,scheduled_date,format,language,caption,asset_url,status,created_by,notion_sync_status) VALUES('pop_and_peel',source,btrim(title),scheduled,fmt,lang,btrim(caption),asset,'pending_review',actor,'pending') ON CONFLICT(source_url) DO NOTHING;
SELECT * INTO STRICT q FROM public.pp_metricool_approval_queue WHERE source_url=source AND brand_key='pop_and_peel';
IF q.caption IS DISTINCT FROM btrim(caption) OR q.asset_url IS DISTINCT FROM asset OR q.scheduled_date IS DISTINCT FROM scheduled OR q.title IS DISTINCT FROM btrim(title) OR q.format IS DISTINCT FROM fmt OR q.language IS DISTINCT FROM lang THEN RAISE EXCEPTION 'approval_conflict' USING ERRCODE='23505'; END IF;
RETURN jsonb_build_object('source_url',q.source_url,'brand_key',q.brand_key,'caption',q.caption,'asset_url',q.asset_url,'scheduled_date',q.scheduled_date,'status',q.status,'notion_sync_status',q.notion_sync_status); END $function$
;
CREATE OR REPLACE FUNCTION public.pp_dispatch_metricool_approval_to_notion()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
BEGIN
-- Neon queue is authoritative; no legacy Make/Vault HTTP dispatch. Pending remains pending until a verified independent sync.
RETURN NEW;
END $function$
;
REVOKE ALL ON FUNCTION public.pp_studio_metricool_approve(uuid,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pp_studio_metricool_approve(uuid,jsonb) TO pp_worker;
