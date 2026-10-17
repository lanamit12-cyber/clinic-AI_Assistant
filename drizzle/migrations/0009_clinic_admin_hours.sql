CREATE TABLE public.clinic_hours (id boolean PRIMARY KEY DEFAULT true CHECK (id), sessions jsonb NOT NULL DEFAULT '[{"label":"Morning","start":"10:30","end":"14:30"},{"label":"Evening","start":"18:30","end":"22:00"}]'::jsonb, updated_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.clinic_hours TO anon, authenticated;
GRANT INSERT, UPDATE ON public.clinic_hours TO authenticated;
GRANT ALL ON public.clinic_hours TO service_role;
ALTER TABLE public.clinic_hours ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Read public clinic hours" ON public.clinic_hours FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Admins insert clinic hours" ON public.clinic_hours FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins update clinic hours" ON public.clinic_hours FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE FUNCTION public.validate_clinic_hours() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
DECLARE s jsonb; prev_end text := '00:00'; BEGIN
IF jsonb_typeof(NEW.sessions) <> 'array' OR jsonb_array_length(NEW.sessions) > 2 THEN RAISE EXCEPTION 'Choose up to two clinic sessions'; END IF;
FOR s IN SELECT value FROM jsonb_array_elements(NEW.sessions) LOOP
IF coalesce(s->>'label','') NOT IN ('Morning','Evening') OR coalesce(s->>'start','') !~ '^([01][0-9]|2[0-3]):(00|30)$' OR coalesce(s->>'end','') !~ '^([01][0-9]|2[0-3]):(00|30)$' OR (s->>'start') >= (s->>'end') OR (s->>'start') < prev_end THEN RAISE EXCEPTION 'Sessions must be ordered, non-overlapping half-hour ranges'; END IF;
prev_end := s->>'end'; END LOOP;
NEW.updated_at := now(); RETURN NEW; END $$;
CREATE TRIGGER validate_clinic_hours BEFORE INSERT OR UPDATE ON public.clinic_hours FOR EACH ROW EXECUTE FUNCTION public.validate_clinic_hours();