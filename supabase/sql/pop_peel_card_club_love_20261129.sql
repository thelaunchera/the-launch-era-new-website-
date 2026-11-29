CREATE OR REPLACE FUNCTION public.shop_card_club_new_ready()
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO 'public', 'storage', 'pg_temp'
AS $function$
select coalesce(jsonb_agg(jsonb_build_object('id',a.design_id,'lang',a.language) order by a.design_id,a.language),'[]'::jsonb)
from (values
  ('vintage-new-love-20261129-01','en'),
  ('vintage-new-love-20261129-02','en'),
  ('vintage-new-love-20261129-03','en'),
  ('vintage-new-love-20261129-04','en'),
  ('vintage-new-love-20261129-05','en'),
  ('vintage-new-love-20261129-06','en'),
  ('vintage-new-love-20261129-07','en'),
  ('vintage-new-love-20261129-08','en'),
  ('vintage-new-love-20261129-09','en'),
  ('vintage-new-love-20261129-10','en'),
  ('vintage-new-love-20261129-11','en'),
  ('vintage-new-love-20261129-12','en'),
  ('vintage-new-love-20261129-13','en'),
  ('vintage-new-love-20261129-14','en'),
  ('vintage-new-baby-miracle-01','en'),
  ('vintage-new-baby-shower-teddy','en'),
  ('vintage-new-birthday-gold-cake','en'),
  ('vintage-new-graduation-navy','es'),
  ('vintage-new-graduation-next-chapter','en'),
  ('vintage-new-thank-you-teacup','en'),
  ('vintage-new-wedding-anniversary-gold','es'),
  ('vintage-new-royal-te-amo','es'),
  ('vintage-new-royal-princess','en'),
  ('vintage-new-royal-king','en'),
  ('vintage-new-royal-queen','en'),
  ('vintage-new-royal-birthday','en'),
  ('vintage-new-royal-make-a-wish','en'),
  ('vintage-new-royal-anniversary','en'),
  ('vintage-new-royal-with-love','en'),
  ('vintage-new-royal-gracias','es'),
  ('vintage-new-royal-con-amor','es'),
  ('vintage-new-royal-muchas-felicidades','es'),
  ('vintage-new-royal-feliz-aniversario','es'),
  ('vintage-new-royal-feliz-cumpleanos','es'),
  ('vintage-new-royal-graduacion-burgundy','es'),
  ('vintage-new-royal-dia-de-las-madres','es'),
  ('vintage-new-invitation-graduation-navy','en'),
  ('vintage-new-invitation-birthday-blush','en'),
  ('vintage-new-invitation-baby-vintage','en'),
  ('vintage-new-graduation-congratulations-gold','en'),
  ('vintage-new-invitation-wedding-lilies','en'),
  ('vintage-new-invitation-baby-pink','en'),
  ('vintage-new-invitation-housewarming-terracotta','en'),
  ('vintage-new-anniversary-romantic-terracotta','en'),
  ('vintage-new-invitation-birthday-floral','en'),
  ('vintage-new-invitation-quinceanera-lavender','en'),
  ('vintage-new-invitation-botanical-terracotta','en'),
  ('vintage-new-invitation-lavender-garden','en'),
  ('vintage-new-invitation-peony-blush','en'),
  ('vintage-new-invitation-spring-wildflowers','en')
) approved(id,lang)
join public.shop_vintage_card_artwork a on a.design_id=approved.id and a.language=approved.lang
join storage.objects o on o.bucket_id='pop-peel-card-delivery' and o.name=a.object_path
where a.verified_at is not null and a.verified_sha256 ~ '^[a-f0-9]{64}$'
and ((a.object_path='vintage/'||a.language||'/'||substring(a.design_id from 9)||'.jpg' and o.metadata->>'mimetype'='image/jpeg') or (a.object_path='vintage/'||a.language||'/'||substring(a.design_id from 9)||'.png' and o.metadata->>'mimetype'='image/png'))
and a.expected_bytes between 10000 and 20971520
and o.metadata->>'size'=a.expected_bytes::text
and exists(select 1 from storage.buckets where id='pop-peel-card-delivery' and public=false);
$function$
