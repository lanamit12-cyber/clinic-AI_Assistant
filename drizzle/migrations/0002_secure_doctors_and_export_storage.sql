DROP POLICY IF EXISTS "Authenticated users can manage doctors" ON public.doctors;

DROP POLICY IF EXISTS "Clinic staff can read appointment exports" ON storage.objects;
DROP POLICY IF EXISTS "Clinic staff can create appointment exports" ON storage.objects;
DROP POLICY IF EXISTS "Clinic staff can update appointment exports" ON storage.objects;
DROP POLICY IF EXISTS "Clinic staff can delete appointment exports" ON storage.objects;

CREATE POLICY "Clinic staff can read appointment exports"
ON storage.objects
FOR SELECT
TO authenticated
USING (bucket_id = 'appointment-exports' AND public.is_clinic_staff(auth.uid()));

CREATE POLICY "Clinic staff can create appointment exports"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'appointment-exports' AND public.is_clinic_staff(auth.uid()));

CREATE POLICY "Clinic staff can update appointment exports"
ON storage.objects
FOR UPDATE
TO authenticated
USING (bucket_id = 'appointment-exports' AND public.is_clinic_staff(auth.uid()))
WITH CHECK (bucket_id = 'appointment-exports' AND public.is_clinic_staff(auth.uid()));

CREATE POLICY "Clinic staff can delete appointment exports"
ON storage.objects
FOR DELETE
TO authenticated
USING (bucket_id = 'appointment-exports' AND public.is_clinic_staff(auth.uid()));