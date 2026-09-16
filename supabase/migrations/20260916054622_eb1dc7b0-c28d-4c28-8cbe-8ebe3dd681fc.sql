CREATE POLICY "Service role manages WhatsApp sessions"
ON public.whatsapp_sessions
FOR ALL
TO service_role
USING (true)
WITH CHECK (true);

CREATE POLICY "Service role manages WhatsApp webhook events"
ON public.whatsapp_webhook_events
FOR ALL
TO service_role
USING (true)
WITH CHECK (true);

CREATE POLICY "Service role manages WhatsApp messages"
ON public.whatsapp_messages
FOR ALL
TO service_role
USING (true)
WITH CHECK (true);