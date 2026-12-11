-- Owner-authenticated R2 readback on 2026-12-10; 4/4 MP3s, stable ETag and measured SHA-256.
-- This is a pinned current-byte baseline, NOT a comparison to the ElevenLabs originals.
-- Historical transfer reported 4/4 uploaded_verified, but original digest values are unavailable.
-- No new storage, table, object writes, playback URLs, or purchase authorization.
CREATE OR REPLACE FUNCTION public.pp_planner_natalia_audio_baseline(p_track text,p_language text)
RETURNS jsonb LANGUAGE sql IMMUTABLE SECURITY INVOKER
SET search_path TO pg_catalog,pg_temp
AS $function$
 SELECT jsonb_build_object('key','planner-audio/natalia/'||a.name,'bytes',a.bytes,'sha256',a.sha256,'mime','audio/mpeg','provenance','owner_authenticated_r2_readback_20261210','source_comparison','not_performed')
 FROM (VALUES
 ('soft','es','softer-day-es.mp3',204832,'649540a1396c421af8934d0753634d0a27df7b9a8dec107d0f78f3ee62ac1d7c'),
 ('soft','en','softer-day-en.mp3',178501,'f859d5bd684fe93ff4b42868818e46c180eb3aceba295094bb43161414332947'),
 ('close','es','close-day-es.mp3',160111,'b6913357b827db509118c62f071f99ff4c7c8b15118bd9d9434aa43984aa3143'),
 ('close','en','close-day-en.mp3',146736,'df140edb3ba99ba78c5aedc8efc7950ce978f55f525b6e0d5640a00814a372c8')
 ) a(track,language,name,bytes,sha256)
 WHERE a.track=p_track AND a.language=p_language
$function$;
REVOKE ALL ON FUNCTION public.pp_planner_natalia_audio_baseline(text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pp_planner_natalia_audio_baseline(text,text) TO pp_worker;
