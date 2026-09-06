import { clinicParts, formatSlot } from "./slots";

export function reminderMessage(patient: string, doctor: string, iso: string) {
  const { date, slot } = clinicParts(iso);
  return `Hi ${patient}, this is a reminder from Clinic Assistant: your appointment with ${doctor} is on ${date} at ${formatSlot(slot)}. Please reply if you need to reschedule.`;
}

/** Create reminder rows for appointments starting within the next 2 hours. */
export async function queueDueReminders() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

  const now = Date.now();
  const { data: appointments, error } = await supabaseAdmin
    .from("appointments")
    .select("id, scheduled_at, status, patients(full_name, phone), doctors(full_name)")
    .gte("scheduled_at", new Date(now).toISOString())
    .lte("scheduled_at", new Date(now + 2 * 60 * 60 * 1000).toISOString())
    .neq("status", "cancelled");
  if (error) throw new Error(error.message);

  let queued = 0;
  for (const a of appointments ?? []) {
    const patient = (a.patients as { full_name?: string; phone?: string | null } | null) ?? {};
    const doctor = (a.doctors as { full_name?: string } | null) ?? {};
    const { error: insertError } = await supabaseAdmin
      .from("appointment_reminders")
      .insert({
        appointment_id: a.id,
        phone: patient.phone ?? null,
        remind_at: new Date(new Date(a.scheduled_at).getTime() - 2 * 60 * 60 * 1000).toISOString(),
        message: reminderMessage(
          patient.full_name ?? "there",
          doctor.full_name ?? "our doctor",
          a.scheduled_at,
        ),
        status: patient.phone ? "pending" : "skipped",
      });
    // Unique appointment_id means already-queued reminders are simply skipped.
    if (!insertError) queued += 1;
  }

  return { checked: appointments?.length ?? 0, queued };
}

export async function listReminders() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("appointment_reminders")
    .select(
      "id, phone, remind_at, message, status, sent_at, appointments(scheduled_at, patients(full_name), doctors(full_name))",
    )
    .order("remind_at", { ascending: false })
    .limit(100);
  if (error) throw new Error(error.message);

  return (data ?? []).map((r) => {
    const appt = r.appointments as
      | {
          scheduled_at: string;
          patients: { full_name?: string } | null;
          doctors: { full_name?: string } | null;
        }
      | null;
    return {
      id: r.id,
      phone: r.phone,
      remind_at: r.remind_at,
      message: r.message,
      status: r.status,
      sent_at: r.sent_at,
      scheduled_at: appt?.scheduled_at ?? null,
      patient: appt?.patients?.full_name ?? "Unknown",
      doctor: appt?.doctors?.full_name ?? "Unknown",
    };
  });
}

export async function setReminderStatus(id: string, status: "pending" | "sent" | "failed") {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { error } = await supabaseAdmin
    .from("appointment_reminders")
    .update({ status, sent_at: status === "sent" ? new Date().toISOString() : null })
    .eq("id", id);
  if (error) throw new Error(error.message);
  return { ok: true };
}
