ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS doctor_id uuid REFERENCES public.doctors(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS patient_id uuid REFERENCES public.patients(id) ON DELETE SET NULL;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  wanted text := COALESCE(NEW.raw_user_meta_data->>'account_type', 'patient');
  linked_patient uuid;
BEGIN
  IF wanted = 'patient' THEN
    SELECT id INTO linked_patient FROM public.patients WHERE email = NEW.email LIMIT 1;
    IF linked_patient IS NULL THEN
      INSERT INTO public.patients (full_name, email, phone)
      VALUES (COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.email), NEW.email, NEW.raw_user_meta_data->>'phone')
      RETURNING id INTO linked_patient;
    END IF;
  END IF;

  INSERT INTO public.profiles (id, email, full_name, patient_id)
  VALUES (NEW.id, NEW.email, NEW.raw_user_meta_data->>'full_name', linked_patient)
  ON CONFLICT (id) DO UPDATE SET patient_id = COALESCE(public.profiles.patient_id, EXCLUDED.patient_id);

  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, CASE WHEN wanted = 'staff' THEN 'staff'::public.app_role ELSE 'patient'::public.app_role END)
  ON CONFLICT (user_id, role) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

CREATE OR REPLACE FUNCTION public.is_clinic_staff(_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role IN ('admin','staff','doctor','receptionist')
  )
$$;

DROP POLICY IF EXISTS "Authenticated users can manage appointments" ON public.appointments;
CREATE POLICY "Clinic staff manage appointments" ON public.appointments
  FOR ALL TO authenticated
  USING (public.is_clinic_staff(auth.uid()))
  WITH CHECK (public.is_clinic_staff(auth.uid()));

CREATE POLICY "Patients read own appointments" ON public.appointments
  FOR SELECT TO authenticated
  USING (patient_id IN (SELECT patient_id FROM public.profiles WHERE id = auth.uid()));

CREATE POLICY "Patients cancel own appointments" ON public.appointments
  FOR UPDATE TO authenticated
  USING (patient_id IN (SELECT patient_id FROM public.profiles WHERE id = auth.uid()))
  WITH CHECK (patient_id IN (SELECT patient_id FROM public.profiles WHERE id = auth.uid()));

DROP POLICY IF EXISTS "Authenticated users can manage patients" ON public.patients;
CREATE POLICY "Clinic staff manage patients" ON public.patients
  FOR ALL TO authenticated
  USING (public.is_clinic_staff(auth.uid()))
  WITH CHECK (public.is_clinic_staff(auth.uid()));

CREATE POLICY "Patients read own record" ON public.patients
  FOR SELECT TO authenticated
  USING (id IN (SELECT patient_id FROM public.profiles WHERE id = auth.uid()));

DROP POLICY IF EXISTS "Authenticated users can manage prescriptions" ON public.prescriptions;
CREATE POLICY "Clinic staff manage prescriptions" ON public.prescriptions
  FOR ALL TO authenticated
  USING (public.is_clinic_staff(auth.uid()))
  WITH CHECK (public.is_clinic_staff(auth.uid()));

DROP POLICY IF EXISTS "Authenticated users can manage invoices" ON public.invoices;
CREATE POLICY "Clinic staff manage invoices" ON public.invoices
  FOR ALL TO authenticated
  USING (public.is_clinic_staff(auth.uid()))
  WITH CHECK (public.is_clinic_staff(auth.uid()));

DROP POLICY IF EXISTS "Authenticated users can manage reminders" ON public.appointment_reminders;
CREATE POLICY "Clinic staff manage reminders" ON public.appointment_reminders
  FOR ALL TO authenticated
  USING (public.is_clinic_staff(auth.uid()))
  WITH CHECK (public.is_clinic_staff(auth.uid()));

CREATE POLICY "Clinic staff read doctors" ON public.doctors
  FOR SELECT TO authenticated USING (true);