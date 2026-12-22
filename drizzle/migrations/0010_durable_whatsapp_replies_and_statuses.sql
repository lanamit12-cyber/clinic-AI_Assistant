ALTER TABLE public.whatsapp_webhook_events ADD COLUMN IF NOT EXISTS run_id text;
ALTER TABLE public.whatsapp_messages ADD COLUMN IF NOT EXISTS delivery_times jsonb NOT NULL DEFAULT '{}'::jsonb, ADD COLUMN IF NOT EXISTS delivery_errors jsonb NOT NULL DEFAULT '[]'::jsonb;
CREATE TABLE public.whatsapp_reply_work (inbound_id text PRIMARY KEY, phone text NOT NULL, body text, state text NOT NULL DEFAULT 'pending', provider_message_id text, error text, created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.whatsapp_reply_work TO authenticated;
GRANT ALL ON public.whatsapp_reply_work TO service_role;
ALTER TABLE public.whatsapp_reply_work ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Reception reads WhatsApp reply work" ON public.whatsapp_reply_work FOR SELECT TO authenticated USING ((select public.has_role((select auth.uid()), 'admin')) OR (select public.has_role((select auth.uid()), 'staff')) OR (select public.has_role((select auth.uid()), 'receptionist')));
CREATE INDEX whatsapp_reply_work_state_idx ON public.whatsapp_reply_work(state,created_at);
CREATE TABLE public.whatsapp_status_events (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), delivery_id text NOT NULL, message_id text NOT NULL, status text NOT NULL, provider_timestamp text, errors jsonb NOT NULL DEFAULT '[]'::jsonb, applied boolean NOT NULL DEFAULT false, created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(delivery_id,message_id,status));
GRANT SELECT ON public.whatsapp_status_events TO authenticated;
GRANT ALL ON public.whatsapp_status_events TO service_role;
ALTER TABLE public.whatsapp_status_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Reception reads WhatsApp statuses" ON public.whatsapp_status_events FOR SELECT TO authenticated USING ((select public.has_role((select auth.uid()), 'admin')) OR (select public.has_role((select auth.uid()), 'staff')) OR (select public.has_role((select auth.uid()), 'receptionist')));
CREATE INDEX whatsapp_status_events_message_idx ON public.whatsapp_status_events(message_id,applied);
CREATE OR REPLACE FUNCTION public.reconcile_whatsapp_status(target_message text) RETURNS boolean LANGUAGE plpgsql SET search_path=public AS $$
DECLARE m public.whatsapp_messages; s public.whatsapp_status_events; old_rank integer; new_rank integer;
BEGIN
SELECT * INTO m FROM public.whatsapp_messages WHERE provider_message_id=target_message AND direction='outbound' FOR UPDATE;
IF NOT FOUND THEN RETURN false; END IF;
FOR s IN SELECT * FROM public.whatsapp_status_events WHERE message_id=target_message AND NOT applied ORDER BY provider_timestamp NULLS LAST,created_at LOOP
old_rank := CASE m.status WHEN 'read' THEN 4 WHEN 'delivered' THEN 3 WHEN 'sent' THEN 2 WHEN 'failed' THEN 1 ELSE 0 END;
new_rank := CASE s.status WHEN 'read' THEN 4 WHEN 'delivered' THEN 3 WHEN 'sent' THEN 2 WHEN 'failed' THEN 1 ELSE 0 END;
IF new_rank>old_rank OR (s.status='failed' AND old_rank<3) THEN m.status := s.status; END IF;
IF s.provider_timestamp IS NOT NULL AND NOT (m.delivery_times ? s.status) THEN m.delivery_times := m.delivery_times || jsonb_build_object(s.status,s.provider_timestamp); END IF;
IF jsonb_array_length(s.errors)>0 THEN m.delivery_errors := m.delivery_errors || s.errors; END IF;
UPDATE public.whatsapp_status_events SET applied=true WHERE id=s.id;
END LOOP;
UPDATE public.whatsapp_messages SET status=m.status,delivery_times=m.delivery_times,delivery_errors=m.delivery_errors WHERE id=m.id;
RETURN true;
END $$;
REVOKE EXECUTE ON FUNCTION public.reconcile_whatsapp_status(text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.reconcile_whatsapp_status(text) TO service_role;