BEGIN;
CREATE OR REPLACE FUNCTION public.pp_card_pin_order_artwork_version()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO pg_catalog, pg_temp
AS $function$
DECLARE
 active_path text;
 active_hash text;
 active_size bigint;
 active_version integer;
BEGIN
 -- Serialize the version lookup with updates to the active artwork row.
 SELECT a.object_path, a.verified_sha256, a.expected_bytes
 INTO active_path, active_hash, active_size
 FROM public.shop_vintage_card_artwork a
 WHERE a.design_id = NEW.design_id AND a.language = NEW.language
 FOR SHARE;
 IF NOT FOUND THEN
  RETURN NEW;
 END IF;

 SELECT v.version_no INTO active_version
 FROM public.pp_card_artwork_versions v
 WHERE v.design_id = NEW.design_id AND v.language = NEW.language
   AND v.object_path = active_path AND v.sha256 = active_hash
   AND v.size_bytes = active_size;
 IF NOT FOUND THEN
  IF EXISTS (
   SELECT 1 FROM public.pp_card_artwork_versions v
   WHERE v.design_id = NEW.design_id AND v.language = NEW.language
  ) THEN
   RAISE EXCEPTION 'Active card artwork version is missing' USING ERRCODE = '23514';
  END IF;
  -- Preserve checkout for artwork outside the version registry.
  RETURN NEW;
 END IF;

 INSERT INTO public.pp_card_order_artwork_versions(order_id, card_key, design_id, language, version_no)
 VALUES (NEW.order_id, NEW.card_key, NEW.design_id, NEW.language, active_version);
 RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION public.pp_card_pin_order_artwork_version() FROM PUBLIC, pp_worker;
CREATE TRIGGER pp_card_pin_order_artwork_version
AFTER INSERT ON public.shop_order_cards
FOR EACH ROW EXECUTE FUNCTION public.pp_card_pin_order_artwork_version();
COMMIT;
