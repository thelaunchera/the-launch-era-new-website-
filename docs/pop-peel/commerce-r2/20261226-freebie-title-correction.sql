-- Applied to production on 2026-12-26. Correct titles only after confirming original covers and delivery platforms.
WITH expected(product,language,old_title,new_title) AS (VALUES
 ('canva','en','Social Media Manager Client Content Planner','Monthly Content Planner'),
 ('canva','es','Planificador de contenido para Social Media Managers','Planificador de contenido mensual'),
 ('notion','en','Monthly Content Planner','Social Media Manager Client Content Planner'),
 ('notion','es','Planificador de contenido mensual','Planificador de contenido para Social Media Managers')
), checked AS (
 SELECT count(*) AS n FROM public.pp_creative_freebie_resources r JOIN expected e USING(product,language)
 WHERE r.title=e.old_title AND r.published AND NOT r.archived AND r.access_verified AND r.rights_verified
)
UPDATE public.pp_creative_freebie_resources r SET title=e.new_title,updated_at=now()
FROM expected e,checked c WHERE c.n=4 AND r.product=e.product AND r.language=e.language AND r.title=e.old_title
RETURNING r.product,r.language,r.title,r.published;
