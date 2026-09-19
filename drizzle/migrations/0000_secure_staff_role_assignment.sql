CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  linked_patient uuid;
BEGIN
  SELECT id INTO linked_patient FROM public.patients WHERE email = NEW.email LIMIT 1;
  IF linked_patient IS NULL THEN
    INSERT INTO public.patients (full_name, email, phone)
    VALUES (COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.email), NEW.email, NEW.raw_user_meta_data->>'phone')
    RETURNING id INTO linked_patient;
  END IF;

  INSERT INTO public.profiles (id, email, full_name, patient_id)
  VALUES (NEW.id, NEW.email, NEW.raw_user_meta_data->>'full_name', linked_patient)
  ON CONFLICT (id) DO UPDATE SET patient_id = COALESCE(public.profiles.patient_id, EXCLUDED.patient_id);

  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, 'patient'::public.app_role)
  ON CONFLICT (user_id, role) DO NOTHING;

  RETURN NEW;
END;
$function$;