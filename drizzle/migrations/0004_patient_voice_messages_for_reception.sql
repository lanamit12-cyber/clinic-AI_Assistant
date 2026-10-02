CREATE TABLE public.patient_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id uuid NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  sender text NOT NULL CHECK (sender IN ('patient', 'siya')),
  body text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.patient_messages TO authenticated;
GRANT ALL ON public.patient_messages TO service_role;
ALTER TABLE public.patient_messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Patients read own voice messages" ON public.patient_messages FOR SELECT TO authenticated USING (patient_id IN (SELECT patient_id FROM public.profiles WHERE id = auth.uid()));
CREATE POLICY "Patients add own voice messages" ON public.patient_messages FOR INSERT TO authenticated WITH CHECK (patient_id IN (SELECT patient_id FROM public.profiles WHERE id = auth.uid()));
CREATE POLICY "Reception reads patient voice messages" ON public.patient_messages FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'staff'::public.app_role) OR public.has_role(auth.uid(), 'receptionist'::public.app_role));
CREATE INDEX patient_messages_created_at_idx ON public.patient_messages (created_at DESC);