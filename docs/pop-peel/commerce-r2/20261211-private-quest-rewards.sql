-- Private Sticker Quest reward catalogue and original PNG authorization.
BEGIN;
CREATE FUNCTION public.pp_private_quest_rewards(p_token text,p_id text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path TO 'pg_catalog','pg_temp'
AS $fn$
DECLARE
 ids constant text[] := ARRAY['creator-blue-pencil-girl','creator-camera-girl','creator-coffee-on-the-go','creator-laptop-girl','creator-hello-creative-girl','creator-pink-goal','creator-lavender-idea','creator-podcast-microphone','creator-cream-bunny','creator-creative-wolf','creator-lavender-kitten','creator-playful-puppy'];
 gate jsonb; entries jsonb; n bigint; distinct_n bigint; asset jsonb;
BEGIN
 IF p_id IS NOT NULL AND NOT (p_id=ANY(ids)) THEN RETURN jsonb_build_object('route','denied'); END IF;
 gate:=public.pp_private_game_asset(p_token,'game-sticker-quest','index.html');
 IF gate->>'route'='legacy' THEN RETURN jsonb_build_object('route','legacy'); END IF;
 IF gate->>'route' IS DISTINCT FROM 'worker' THEN RETURN jsonb_build_object('route','denied'); END IF;
 SELECT count(*),count(DISTINCT c.public_id),
 jsonb_agg(jsonb_build_object('id',c.public_id,'title',c.title,'category',c.category,'source_bytes',r.source_bytes) ORDER BY array_position(ids,c.public_id)),
 (jsonb_agg(jsonb_build_object('key',r.r2_key,'bytes',r.source_bytes,'mime',r.mime_type,'sha256',r.sha256)) FILTER (WHERE c.public_id=p_id))->0
 INTO n,distinct_n,entries,asset
 FROM public.shop_catalog c JOIN public.stickers s ON s.id=c.sticker_id
 JOIN public.pop_peel_r2_objects r ON r.bucket_id='pop-peel-originals' AND r.r2_key='originals/'||c.storage_path
 WHERE c.public_id=ANY(ids) AND c.original_verified AND c.published AND c.review_state='qualified' AND s.status='ready'
 AND c.storage_path ~ '^catalog/[a-z0-9][a-z0-9_./-]{0,200}[.]png$' AND position('..' in c.storage_path)=0
 AND r.status='verified' AND r.verified_at IS NOT NULL AND r.mime_type='image/png'
 AND r.source_bytes BETWEEN 8 AND 20971520 AND r.sha256 ~ '^[a-f0-9]{64}$';
 IF n<>12 OR distinct_n<>12 THEN RETURN jsonb_build_object('route','denied'); END IF;
 IF p_id IS NULL THEN RETURN jsonb_build_object('route','worker','stickers',entries); END IF;
 IF asset IS NULL THEN RETURN jsonb_build_object('route','denied'); END IF;
 RETURN jsonb_build_object('route','worker','asset',asset);
END;
$fn$;
REVOKE ALL ON FUNCTION public.pp_private_quest_rewards(text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pp_private_quest_rewards(text,text) TO pp_worker;
COMMIT;
