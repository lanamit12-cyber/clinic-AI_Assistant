CREATE OR REPLACE FUNCTION public.is_clinic_staff(_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
      AND role IN ('admin'::public.app_role, 'staff'::public.app_role, 'doctor'::public.app_role, 'receptionist'::public.app_role)
  )
$$;

REVOKE ALL ON FUNCTION public.is_clinic_staff(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_clinic_staff(uuid) TO authenticated, service_role;

DROP POLICY IF EXISTS "Clinic staff read doctors" ON public.doctors;
CREATE POLICY "Signed in users read doctors"
ON public.doctors FOR SELECT
TO authenticated
USING (true);

DROP POLICY IF EXISTS "Clinic staff manage doctors" ON public.doctors;
CREATE POLICY "Admins manage doctors"
ON public.doctors FOR ALL
TO authenticated
USING (public.has_role(auth.uid(), 'admin'::public.app_role))
WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated;

CREATE INDEX IF NOT EXISTS profiles_patient_id_idx ON public.profiles(patient_id);
CREATE INDEX IF NOT EXISTS profiles_doctor_id_idx ON public.profiles(doctor_id);