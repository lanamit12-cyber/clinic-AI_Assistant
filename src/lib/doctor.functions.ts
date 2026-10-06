import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const getDoctorPortal = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const [roles, profile] = await Promise.all([
      supabase.from("user_roles").select("role").eq("user_id", userId),
      supabase.from("profiles").select("doctor_id").eq("id", userId).maybeSingle(),
    ]);
    if (roles.error || profile.error) throw new Error("Could not verify doctor access.");
    if (!roles.data?.some((row) => row.role === "doctor")) throw new Error("Doctor access is required.");
    const doctorId = profile.data?.doctor_id;
    if (!doctorId) throw new Error("This account is not linked to a doctor profile.");
    const [doctor, appointments] = await Promise.all([
      supabase.from("doctors").select("id, full_name, specialty").eq("id", doctorId).single(),
      supabase.from("appointments")
        .select("id, patient_id, scheduled_at, status, notes, patients(id, full_name, phone, email)")
        .eq("doctor_id", doctorId).order("scheduled_at", { ascending: false }),
    ]);
    if (doctor.error || appointments.error) throw new Error("Could not load your doctor portal.");
    return { doctor: doctor.data, appointments: appointments.data ?? [] };
  });