ALTER TABLE public.whatsapp_messages
  ADD COLUMN IF NOT EXISTS read_at timestamptz;

ALTER TABLE public.whatsapp_sessions
  ADD COLUMN IF NOT EXISTS manual_mode boolean NOT NULL DEFAULT false;

CREATE INDEX IF NOT EXISTS whatsapp_messages_phone_created_at_idx
  ON public.whatsapp_messages (phone, created_at DESC);

CREATE INDEX IF NOT EXISTS whatsapp_messages_unread_inbound_idx
  ON public.whatsapp_messages (phone, created_at DESC)
  WHERE direction = 'inbound' AND read_at IS NULL;