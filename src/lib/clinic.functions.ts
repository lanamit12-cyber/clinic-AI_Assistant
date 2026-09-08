import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { todayISODate } from "./slots";

const appointmentStatusSchema = z.enum(["scheduled", "completed", "cancelled"]);

export const getDashboardStats = createServerFn({ method: "GET" })
  .middleware([])
  .handler(async () => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [{ count: patientsCount }, { count: doctorsCount }, { count: appointmentsCount }, { data: todayAppointments }] = await Promise.all([
      supabaseAdmin.from("patients").select("*", { count: "exact", head: true }),
      supabaseAdmin.from("doctors").select("*", { count: "exact", head: true }),
      supabaseAdmin.from("appointments").select("*", { count: "exact", head: true }),
      supabaseAdmin
        .from("appointments")
        .select("id, scheduled_at, status, notes, patients(full_name), doctors(full_name, specialty)")
        .gte("scheduled_at", new Date(`${todayISODate()}T00:00:00+05:30`).toISOString())
        .lt("scheduled_at", new Date(`${todayISODate()}T23:59:59+05:30`).toISOString())
        .order("scheduled_at", { ascending: true })
        .limit(50),
    ]);

    return {
      patientsCount: patientsCount ?? 0,
      doctorsCount: doctorsCount ?? 0,
      appointmentsCount: appointmentsCount ?? 0,
      todayAppointments: todayAppointments ?? [],
    };
  });

export const getPatients = createServerFn({ method: "GET" }).handler(async () => {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("patients")
    .select("*")
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return data ?? [];
});

export const getPatient = createServerFn({ method: "GET" })
  .inputValidator((data) => z.object({ id: z.string() }).parse(data))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [{ data: patient }, { data: appointments }, { data: prescriptions }, { data: invoices }] = await Promise.all([
      supabaseAdmin.from("patients").select("*").eq("id", data.id).single(),
      supabaseAdmin
        .from("appointments")
        .select("id, scheduled_at, status, notes, doctors(full_name, specialty)")
        .eq("patient_id", data.id)
        .order("scheduled_at", { ascending: false }),
      supabaseAdmin
        .from("prescriptions")
        .select("id, medication, dosage, instructions, created_at, doctors(full_name)")
        .eq("patient_id", data.id)
        .order("created_at", { ascending: false }),
      supabaseAdmin
        .from("invoices")
        .select("id, amount, status, due_date, description")
        .eq("patient_id", data.id)
        .order("created_at", { ascending: false }),
    ]);
    return { patient, appointments: appointments ?? [], prescriptions: prescriptions ?? [], invoices: invoices ?? [] };
  });

export const createPatient = createServerFn({ method: "POST" })
  .inputValidator((data) =>
    z
      .object({
        full_name: z.string().min(1),
        phone: z.string().optional(),
        email: z.string().email().optional().or(z.literal("")),
        date_of_birth: z.string().optional(),
        address: z.string().optional(),
        medical_history: z.string().optional(),
      })
      .parse(data)
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const payload = {
      full_name: data.full_name,
      phone: data.phone || null,
      email: data.email || null,
      date_of_birth: data.date_of_birth || null,
      address: data.address || null,
      medical_history: data.medical_history || null,
    };
    const { data: patient, error } = await supabaseAdmin.from("patients").insert(payload).select().single();
    if (error) throw new Error(error.message);
    return patient;
  });

export const getDoctors = createServerFn({ method: "GET" }).handler(async () => {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.from("doctors").select("*").order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return data ?? [];
});

export const createDoctor = createServerFn({ method: "POST" })
  .inputValidator((data) =>
    z
      .object({
        full_name: z.string().min(1),
        specialty: z.string().min(1),
        phone: z.string().optional(),
        email: z.string().email().optional().or(z.literal("")),
        bio: z.string().optional(),
      })
      .parse(data)
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const payload = {
      full_name: data.full_name,
      specialty: data.specialty,
      phone: data.phone || null,
      email: data.email || null,
      bio: data.bio || null,
    };
    const { data: doctor, error } = await supabaseAdmin.from("doctors").insert(payload).select().single();
    if (error) throw new Error(error.message);
    return doctor;
  });

export const getAppointments = createServerFn({ method: "GET" }).handler(async () => {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("appointments")
    .select("id, scheduled_at, status, notes, patients(full_name), doctors(full_name, specialty)")
    .order("scheduled_at", { ascending: false });
  if (error) throw new Error(error.message);
  return data ?? [];
});

export const createAppointment = createServerFn({ method: "POST" })
  .inputValidator((data) =>
    z
      .object({
        patient_id: z.string(),
        doctor_id: z.string(),
        scheduled_at: z.string(),
        status: appointmentStatusSchema.default("scheduled"),
        notes: z.string().optional(),
      })
      .parse(data)
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const payload = {
      patient_id: data.patient_id,
      doctor_id: data.doctor_id,
      scheduled_at: data.scheduled_at,
      status: data.status,
      notes: data.notes || null,
    };
    const { data: appointment, error } = await supabaseAdmin.from("appointments").insert(payload).select().single();
    if (error) throw new Error(error.message);
    return appointment;
  });

export const updateAppointmentStatus = createServerFn({ method: "POST" })
  .inputValidator((data) =>
    z.object({ id: z.string(), status: appointmentStatusSchema }).parse(data),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: appointment, error } = await supabaseAdmin
      .from("appointments")
      .update({ status: data.status })
      .eq("id", data.id)
      .select()
      .single();
    if (error) throw new Error(error.message);
    return appointment;
  });

export const getExports = createServerFn({ method: "GET" }).handler(async () => {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: files, error } = await supabaseAdmin.storage
    .from("appointment-exports")
    .list("", { sortBy: { column: "created_at", order: "desc" }, limit: 60 });
  if (error) throw new Error(error.message);

  const exports = await Promise.all(
    (files ?? [])
      .filter((f) => f.name.endsWith(".xlsx"))
      .map(async (f) => {
        const { data: signed } = await supabaseAdmin.storage
          .from("appointment-exports")
          .createSignedUrl(f.name, 3600);
        return {
          name: f.name,
          createdAt: f.created_at,
          size: (f.metadata as { size?: number } | null)?.size ?? 0,
          url: signed?.signedUrl ?? null,
        };
      }),
  );
  return exports;
});

/* -------------------------- patient self-service -------------------------- */

export const getMyAccount = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [{ data: profile }, { data: roles }] = await Promise.all([
      supabaseAdmin
        .from("profiles")
        .select("id, full_name, email, patient_id, doctor_id")
        .eq("id", context.userId)
        .maybeSingle(),
      supabaseAdmin.from("user_roles").select("role").eq("user_id", context.userId),
    ]);
    const roleList = (roles ?? []).map((r) => r.role as string);
    return {
      profile: profile ?? null,
      roles: roleList,
      isStaff: roleList.some((r) => ["admin", "staff", "doctor", "receptionist"].includes(r)),
      isPatient: roleList.includes("patient"),
    };
  });

export const getMyAppointments = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: profile } = await supabaseAdmin
      .from("profiles")
      .select("patient_id")
      .eq("id", context.userId)
      .maybeSingle();
    if (!profile?.patient_id) return [];
    const { data, error } = await supabaseAdmin
      .from("appointments")
      .select("id, scheduled_at, status, notes, doctors(full_name, specialty)")
      .eq("patient_id", profile.patient_id)
      .order("scheduled_at", { ascending: false });
    if (error) throw new Error(error.message);
    return data ?? [];
  });

export const cancelMyAppointment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ id: z.string() }).parse(data))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: profile } = await supabaseAdmin
      .from("profiles")
      .select("patient_id")
      .eq("id", context.userId)
      .maybeSingle();
    if (!profile?.patient_id) throw new Error("No patient record linked to this account.");
    const { error } = await supabaseAdmin
      .from("appointments")
      .update({ status: "cancelled" })
      .eq("id", data.id)
      .eq("patient_id", profile.patient_id);
    if (error) throw new Error(error.message);
    await supabaseAdmin
      .from("appointment_reminders")
      .update({ status: "skipped" })
      .eq("appointment_id", data.id);
    return { ok: true };
  });
