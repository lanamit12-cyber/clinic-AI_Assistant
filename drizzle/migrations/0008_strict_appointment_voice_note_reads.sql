DROP POLICY "Read voice notes for accessible appointments" ON storage.objects;
CREATE POLICY "Read voice notes for accessible appointments" ON storage.objects FOR SELECT TO authenticated USING (
 bucket_id = 'appointment-voice-notes' AND EXISTS (
 SELECT 1 FROM public.appointments a JOIN public.profiles p ON p.id = auth.uid()
 WHERE a.voice_note_path = storage.objects.name AND (
 (public.has_role(auth.uid(), 'patient') AND a.patient_id = p.patient_id)
 OR public.has_role(auth.uid(), 'receptionist') OR public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'staff')
 OR (public.has_role(auth.uid(), 'doctor') AND a.doctor_id = p.doctor_id)
 )));
