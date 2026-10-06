CREATE TABLE public.receptionist_requests (user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE, email text NOT NULL, status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')), created_at timestamptz NOT NULL DEFAULT now(), reviewed_at timestamptz, reviewed_by uuid);
GRANT SELECT ON public.receptionist_requests TO authenticated;
GRANT ALL ON public.receptionist_requests TO service_role;
ALTER TABLE public.receptionist_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Read own or reception requests" ON public.receptionist_requests FOR SELECT TO authenticated USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'staff') OR public.has_role(auth.uid(), 'receptionist'));
CREATE OR REPLACE FUNCTION public.review_receptionist_request(target_user uuid, approve boolean) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
IF NOT (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'staff') OR public.has_role(auth.uid(), 'receptionist')) THEN RAISE EXCEPTION 'Clinic approval access required'; END IF;
IF target_user = auth.uid() THEN RAISE EXCEPTION 'You cannot approve yourself'; END IF;
PERFORM 1 FROM public.receptionist_requests WHERE user_id = target_user AND status = 'pending' FOR UPDATE;
IF NOT FOUND THEN RAISE EXCEPTION 'Pending request not found'; END IF;
IF approve THEN INSERT INTO public.user_roles (user_id, role) VALUES (target_user, 'receptionist') ON CONFLICT (user_id, role) DO NOTHING; END IF;
UPDATE public.receptionist_requests SET status = CASE WHEN approve THEN 'approved' ELSE 'rejected' END, reviewed_at = now(), reviewed_by = auth.uid() WHERE user_id = target_user;
END $$;
REVOKE ALL ON FUNCTION public.review_receptionist_request(uuid, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.review_receptionist_request(uuid, boolean) TO authenticated;
