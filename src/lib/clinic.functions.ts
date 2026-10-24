import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { todayISODate } from "./slots";

const appointmentStatusSchema = z.enum(["scheduled", "completed", "cancelled"]);

type ClinicRole = "admin" | "staff" | "doctor" | "receptionist" | "patient";

async function requireRole(userId: string, allowed: ClinicRole[]) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const [{ data: roles }, { data: profile }] = await Promise.all([
    supabaseAdmin.from("user_roles").select("role").eq("user_id", userId),
    supabaseAdmin.from("profiles").select("doctor_id, patient_id").eq("id", userId).maybeSingle(),
  ]);
  const roleList = (roles ?? []).map((row) => row.role as ClinicRole);
  if (!roleList.some((role) => allowed.includes(role))) throw new Error("You do not have permission to do that.");
  return { roles: roleList, doctorId: profile?.doctor_id ?? null, patientId: profile?.patient_id ?? null };
}

async function doctorPatientIds(doctorId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("appointments")
    .select("patient_id")
    .eq("doctor_id", doctorId);
  if (error) throw new Error(error.message);
  return Array.from(new Set((data ?? []).map((row) => row.patient_id)));
}

export const getDashboardStats = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: roleRows, error: roleError } = await context.supabase.from("user_roles").select("role").eq("user_id", context.userId);
    if (roleError || !roleRows?.some((row) => ["admin", "staff", "receptionist"].includes(row.role))) throw new Error("Reception access is required.");
    const access: { roles: ClinicRole[]; doctorId: string | null } = { roles: roleRows.map((row) => row.role as ClinicRole).filter((role) => role !== "doctor"), doctorId: null };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    let todayQuery = supabaseAdmin
      .from("appointments")
      .select("id, scheduled_at, status, notes, voice_note_path, patients(full_name), doctors(full_name, specialty)")
      .gte("scheduled_at", new Date(`${todayISODate()}T00:00:00+05:30`).toISOString())
      .lt("scheduled_at", new Date(`${todayISODate()}T23:59:59+05:30`).toISOString())
      .order("scheduled_at", { ascending: true })
      .limit(100);
    if (access.roles.includes("doctor")) {
      if (!access.doctorId) throw new Error("This doctor account is not linked to a doctor record.");
      todayQuery = todayQuery.eq("doctor_id", access.doctorId);
    }
    const doctorPatientList = access.roles.includes("doctor") && access.doctorId
      ? await doctorPatientIds(access.doctorId)
      : null;
    const patientCountQuery = supabaseAdmin.from("patients").select("*", { count: "exact", head: true });
    const appointmentCountQuery = supabaseAdmin.from("appointments").select("*", { count: "exact", head: true });
    const [{ count: patientsCount }, { count: doctorsCount }, { count: appointmentsCount }, { data: todayAppointments }] = await Promise.all([
      doctorPatientList ? patientCountQuery.in("id", doctorPatientList.length ? doctorPatientList : ["00000000-0000-0000-0000-000000000000"]) : patientCountQuery,
      access.roles.includes("doctor") ? Promise.resolve({ count: access.doctorId ? 1 : 0 }) : supabaseAdmin.from("doctors").select("*", { count: "exact", head: true }),
      access.roles.includes("doctor") && access.doctorId ? appointmentCountQuery.eq("doctor_id", access.doctorId) : appointmentCountQuery,
      todayQuery,
    ]);

    return {
      patientsCount: patientsCount ?? 0,
      doctorsCount: doctorsCount ?? 0,
      appointmentsCount: appointmentsCount ?? 0,
      todayAppointments: todayAppointments ?? [],
      roles: access.roles,
      doctorId: access.doctorId,
    };
  });

export const getReceptionReview = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireRole(context.userId, ["admin", "staff", "receptionist"]);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [visits, voice, whatsapp] = await Promise.all([
      supabaseAdmin.from("appointments").select("id, scheduled_at, status, notes, voice_note_path, created_at, updated_at, patients(full_name), doctors(full_name)").order("scheduled_at", { ascending: false }).limit(500),
      supabaseAdmin.from("patient_messages").select("id, body, sender, created_at, patients(full_name)").eq("sender", "patient").order("created_at", { ascending: false }).limit(20),
      supabaseAdmin.from("whatsapp_messages").select("id, body, phone, created_at").eq("direction", "inbound").order("created_at", { ascending: false }).limit(20),
    ]);
    if (visits.error) throw new Error(visits.error.message);
    if (voice.error) throw new Error(voice.error.message);
    if (whatsapp.error) throw new Error(whatsapp.error.message);
    return { appointments: visits.data ?? [], voiceMessages: voice.data ?? [], whatsappMessages: whatsapp.data ?? [] };
  });

export const getPatients = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const access = await requireRole(context.userId, ["admin", "staff", "doctor", "receptionist"]);
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  let query = supabaseAdmin
    .from("patients")
    .select("*")
    .order("created_at", { ascending: false });
  if (access.roles.includes("doctor")) {
    if (!access.doctorId) throw new Error("This doctor account is not linked to a doctor record.");
    const patientIds = await doctorPatientIds(access.doctorId);
    if (patientIds.length === 0) return [];
    query = query.in("id", patientIds);
  }
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return data ?? [];
});

export const getPatient = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ id: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }) => {
    const access = await requireRole(context.userId, ["admin", "staff", "doctor", "receptionist"]);
    const supabaseAdmin = context.supabase;
    if (access.roles.includes("doctor")) {
      if (!access.doctorId) throw new Error("This doctor account is not linked to a doctor record.");
      const { data: assigned } = await supabaseAdmin
        .from("appointments")
        .select("id")
        .eq("doctor_id", access.doctorId)
        .eq("patient_id", data.id)
        .limit(1)
        .maybeSingle();
      if (!assigned) throw new Error("You do not have access to this patient.");
    }
    const [patientResult, appointmentResult, prescriptionResult, invoiceResult] = await Promise.all([
      supabaseAdmin.from("patients").select("*").eq("id", data.id).single(),
      supabaseAdmin
        .from("appointments")
        .select("id, scheduled_at, status, notes, doctors(full_name, specialty)")
        .eq("patient_id", data.id)
        .match(access.roles.includes("doctor") && access.doctorId ? { doctor_id: access.doctorId } : {})
        .order("scheduled_at", { ascending: false }),
      supabaseAdmin
        .from("prescriptions")
        .select("id, medication, dosage, instructions, created_at, doctors(full_name)")
        .eq("patient_id", data.id)
        .match(access.roles.includes("doctor") && access.doctorId ? { doctor_id: access.doctorId } : {})
        .order("created_at", { ascending: false }),
      access.roles.includes("doctor")
        ? Promise.resolve({ data: [] })
        : supabaseAdmin
            .from("invoices")
            .select("id, amount, status, due_date, description")
            .eq("patient_id", data.id)
            .order("created_at", { ascending: false }),
    ]);
    if (patientResult.error || appointmentResult.error || prescriptionResult.error || ("error" in invoiceResult && invoiceResult.error)) throw new Error("Could not load this patient record.");
    return { patient: patientResult.data, appointments: appointmentResult.data ?? [], prescriptions: prescriptionResult.data ?? [], invoices: invoiceResult.data ?? [] };
  });

export const createPatient = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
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
  .handler(async ({ data, context }) => {
    await requireRole(context.userId, ["admin", "staff", "receptionist"]);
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

export const getDoctors = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  await requireRole(context.userId, ["admin", "staff", "doctor", "receptionist"]);
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.from("doctors").select("*").order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return data ?? [];
});

export const getMyAccess = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [{ data: roles }, { data: profile }] = await Promise.all([
      supabaseAdmin.from("user_roles").select("role").eq("user_id", context.userId),
      supabaseAdmin.from("profiles").select("full_name, email, doctor_id, patient_id").eq("id", context.userId).maybeSingle(),
    ]);
    return {
      roles: (roles ?? []).map((row) => row.role as ClinicRole),
      profile: profile ?? null,
    };
  });

export const createDoctor = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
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
  .handler(async ({ data, context }) => {
    await requireRole(context.userId, ["admin"]);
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

export const getAppointments = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const access = await requireRole(context.userId, ["admin", "staff", "doctor", "receptionist"]);
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  let query = supabaseAdmin
    .from("appointments")
    .select("id, scheduled_at, status, notes, patients(full_name), doctors(full_name, specialty)")
    .order("scheduled_at", { ascending: false });
  const doctorOnly = access.roles.includes("doctor") && !access.roles.some((role) => ["admin", "staff", "receptionist"].includes(role));
  if (doctorOnly) {
    if (!access.doctorId) throw new Error("This doctor account is not linked to a doctor record.");
    query = query.eq("doctor_id", access.doctorId);
  }
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return data ?? [];
});

export const createAppointment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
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
  .handler(async ({ data, context }) => {
    await requireRole(context.userId, ["admin", "staff", "receptionist"]);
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
  .middleware([requireSupabaseAuth])
  .inputValidator((data) =>
    z.object({ id: z.string(), status: appointmentStatusSchema }).parse(data),
  )
  .handler(async ({ data, context }) => {
    const access = await requireRole(context.userId, ["admin", "staff", "doctor", "receptionist"]);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    let query = supabaseAdmin
      .from("appointments")
      .update({ status: data.status })
      .eq("id", data.id);
    const doctorOnly = access.roles.includes("doctor") && !access.roles.some((role) => ["admin", "staff", "receptionist"].includes(role));
    if (doctorOnly) {
      if (!access.doctorId) throw new Error("This doctor account is not linked to a doctor record.");
      query = query.eq("doctor_id", access.doctorId);
    }
    const { data: appointment, error } = await query.select().single();
    if (error) throw new Error(error.message);
    return appointment;
  });

export const getExports = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  await requireRole(context.userId, ["admin", "staff", "receptionist"]);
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
    const { data: profile } = await supabaseAdmin
      .from("profiles")
      .select("id, full_name, email, patient_id, doctor_id")
      .eq("id", context.userId)
      .maybeSingle();
    const access = await requireRole(context.userId, ["admin", "staff", "doctor", "receptionist", "patient"]);
    const roleList = access.roles;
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
    await requireRole(context.userId, ["patient"]);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: profile } = await supabaseAdmin
      .from("profiles")
      .select("patient_id")
      .eq("id", context.userId)
      .maybeSingle();
    if (!profile?.patient_id) return [];
    const { data, error } = await supabaseAdmin
      .from("appointments")
      .select("id, scheduled_at, status, notes, voice_note_path, doctors(full_name, specialty)")
      .eq("patient_id", profile.patient_id)
      .order("scheduled_at", { ascending: false });
    if (error) throw new Error(error.message);
    return data ?? [];
  });

export const cancelMyAppointment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ id: z.string() }).parse(data))
  .handler(async ({ data, context }) => {
    await requireRole(context.userId, ["patient"]);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: profile } = await supabaseAdmin
      .from("profiles")
      .select("patient_id")
      .eq("id", context.userId)
      .maybeSingle();
    if (!profile?.patient_id) throw new Error("No patient record linked to this account.");
    const { data: appointment, error: appointmentError } = await supabaseAdmin
      .from("appointments")
      .select("id, scheduled_at, status")
      .eq("id", data.id)
      .eq("patient_id", profile.patient_id)
      .maybeSingle();
    if (appointmentError) throw new Error(appointmentError.message);
    if (!appointment) throw new Error("Appointment not found.");
    if (appointment.status !== "scheduled") throw new Error("Only scheduled appointments can be cancelled.");
    if (new Date(appointment.scheduled_at).getTime() <= Date.now()) {
      throw new Error("Past appointments cannot be cancelled.");
    }
    const { data: cancelled, error } = await supabaseAdmin
      .from("appointments")
      .update({ status: "cancelled" })
      .eq("id", data.id)
      .eq("patient_id", profile.patient_id)
      .eq("status", "scheduled")
      .select("id")
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!cancelled) throw new Error("This appointment could not be cancelled.");
    await supabaseAdmin
      .from("appointment_reminders")
      .update({ status: "skipped" })
      .eq("appointment_id", data.id);
    return { ok: true };
  });
