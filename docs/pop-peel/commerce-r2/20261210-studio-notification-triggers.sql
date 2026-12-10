CREATE FUNCTION pop_peel_private.pp_notify_live_purchase() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $fn$
DECLARE recipient text;
BEGIN
 IF NEW.is_test IS DISTINCT FROM false OR NEW.status NOT IN ('paid','fulfilled') OR NEW.stripe_checkout_session_id IS NULL OR NEW.stripe_checkout_session_id !~ '^cs_live_[A-Za-z0-9]+$' OR NEW.stripe_payment_intent_id IS NULL OR NEW.stripe_payment_intent_id !~ '^pi_[A-Za-z0-9]+$' THEN RETURN NEW; END IF;
 IF TG_OP='UPDATE' THEN IF OLD.status IN ('paid','fulfilled') AND OLD.is_test IS FALSE THEN RETURN NEW; END IF; END IF;
 SELECT a.checkout_email INTO recipient FROM public.shop_checkout_attempts a WHERE a.order_id=NEW.id AND a.payment_confirmed_at IS NOT NULL AND a.stripe_session_id=NEW.stripe_checkout_session_id AND a.expected_total_cents=NEW.total_cents AND lower(a.currency)=lower(NEW.currency);
 IF NOT FOUND THEN RETURN NEW; END IF;
 INSERT INTO public.studio_notifications(event_key,event_type,title,message,customer_email,amount_cents,currency,metadata,email_status)
 VALUES ('neon:purchase:'||NEW.id,'purchase','Nueva compra','Pedido confirmado',recipient,NEW.total_cents,upper(NEW.currency),jsonb_build_object('order_id',NEW.id),'pending') ON CONFLICT(event_key) DO NOTHING;
 RETURN NEW;
END; $fn$;

CREATE FUNCTION pop_peel_private.pp_notify_freebie_request() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $fn$
DECLARE state text;
BEGIN
 state:=CASE WHEN NEW.delivery_status IN ('accepted','delivered') THEN 'sent' WHEN NEW.delivery_status IN ('failed','bounced') THEN 'failed' ELSE 'pending' END;
 IF TG_OP='INSERT' THEN
 INSERT INTO public.studio_notifications(event_key,event_type,title,message,customer_email,metadata,email_status,email_provider_id,email_sent_at)
 VALUES ('neon:freebie:'||NEW.id,'freebie','Nueva solicitud de freebie',NEW.product,NEW.email,jsonb_build_object('request_id',NEW.id,'language',NEW.language),state,NEW.provider_message_id,CASE WHEN state='sent' THEN NEW.updated_at ELSE NULL END) ON CONFLICT(event_key) DO NOTHING;
 ELSE
 UPDATE public.studio_notifications SET email_status=state,email_provider_id=coalesce(NEW.provider_message_id,email_provider_id),email_sent_at=CASE WHEN state='sent' THEN coalesce(email_sent_at,NEW.updated_at) ELSE email_sent_at END WHERE event_key='neon:freebie:'||NEW.id;
 END IF;
 RETURN NEW;
END; $fn$;

CREATE FUNCTION pop_peel_private.pp_notify_purchase_delivery() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $fn$
BEGIN
 UPDATE public.studio_notifications SET email_status=CASE WHEN NEW.status='sent' THEN 'sent' WHEN NEW.status='failed' THEN 'failed' ELSE 'pending' END,email_provider_id=coalesce(NEW.provider_message_id,email_provider_id),email_sent_at=coalesce(NEW.sent_at,email_sent_at) WHERE event_key='neon:purchase:'||NEW.order_id;
 RETURN NEW;
END; $fn$;

REVOKE ALL ON FUNCTION pop_peel_private.pp_notify_live_purchase() FROM PUBLIC;

REVOKE ALL ON FUNCTION pop_peel_private.pp_notify_freebie_request() FROM PUBLIC;

REVOKE ALL ON FUNCTION pop_peel_private.pp_notify_purchase_delivery() FROM PUBLIC;

CREATE TRIGGER pp_studio_notify_live_purchase AFTER INSERT OR UPDATE OF status,is_test ON public.orders FOR EACH ROW EXECUTE FUNCTION pop_peel_private.pp_notify_live_purchase();

CREATE TRIGGER pp_studio_notify_freebie AFTER INSERT OR UPDATE OF delivery_status,provider_message_id ON public.pp_creative_freebie_requests FOR EACH ROW EXECUTE FUNCTION pop_peel_private.pp_notify_freebie_request();

CREATE TRIGGER pp_studio_notify_purchase_delivery AFTER INSERT OR UPDATE OF status,provider_message_id,sent_at ON public.shop_delivery_jobs FOR EACH ROW EXECUTE FUNCTION pop_peel_private.pp_notify_purchase_delivery();
