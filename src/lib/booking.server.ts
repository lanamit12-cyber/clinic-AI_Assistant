import { allSlots, clinicParts, formatSlot, slotToISO } from "./slots";
import { readClinicHours } from "./clinic-hours.server";
import { hoursSummary } from "./clinic-hours";

export async function listDoctors() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("doctors")
    .select("id, full_name, specialty")
    .order("full_name");
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function slotAvailability(date: string, doctorId?: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  let q = supabaseAdmin
    .from("appointments")
    .select("scheduled_at, doctor_id, status")
    .gte("scheduled_at", slotToISO(date, "00:00"))
    .lt("scheduled_at", slotToISO(date, "23:59"));
  if (doctorId) q = q.eq("doctor_id", doctorId);
  const { data, error } = await q;
  if (error) throw new Error(error.message);

  const taken = new Set(
    (data ?? [])
      .filter((a) => a.status !== "cancelled")
      .map((a) => clinicParts(a.scheduled_at).slot),
  );

  return allSlots(await readClinicHours()).map((slot) => ({
    slot,
    label: formatSlot(slot),
    available: !taken.has(slot),
  }));
}

export type BookingInput = {
  full_name: string;
  patient_id?: string | undefined;
  phone?: string | undefined;
  email?: string | undefined;
  date: string;
  slot: string;
  doctor_id?: string | undefined;
  notes?: string | undefined;
  voice_note_path?: string | undefined;
};

export async function bookSlot(input: BookingInput) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date) || !Number.isFinite(new Date(`${input.date}T00:00:00+05:30`).getTime())) {
    throw new Error("Please choose a valid appointment date.");
  }
  const sessions = await readClinicHours();
  if (!allSlots(sessions).includes(input.slot)) {
    throw new Error(`That time is outside clinic hours: ${hoursSummary(sessions)}.`);
  }
  if (new Date(slotToISO(input.date, input.slot)).getTime() <= Date.now()) {
    throw new Error("That time has passed. Please choose a future appointment.");
  }

  let doctorId = input.doctor_id;
  if (!doctorId) {
    const doctors = await listDoctors();
    doctorId = doctors[0]?.id;
  }
  if (!doctorId) throw new Error("No doctors are available right now.");

  const availability = await slotAvailability(input.date, doctorId);
  if (!availability.find((s) => s.slot === input.slot)?.available) {
    throw new Error("That time slot is already booked. Please pick another one.");
  }

  // Reuse an existing patient record when phone or email matches.
  let patientId: string | undefined = input.patient_id;
  if (!patientId && (input.phone || input.email)) {
    const filters: string[] = [];
    if (input.phone) filters.push(`phone.eq.${input.phone}`);
    if (input.email) filters.push(`email.eq.${input.email}`);
    const { data: existing } = await supabaseAdmin
      .from("patients")
      .select("id")
      .or(filters.join(","))
      .limit(1);
    patientId = existing?.[0]?.id;
  }

  if (!patientId) {
    const { data: created, error: createError } = await supabaseAdmin
      .from("patients")
      .insert({
        full_name: input.full_name,
        phone: input.phone || null,
        email: input.email || null,
      })
      .select("id")
      .single();
    if (createError) throw new Error(createError.message);
    patientId = created.id;
  }

  if (input.patient_id) {
    const { data: patient, error: patientError } = await supabaseAdmin
      .from("patients")
      .update({
        full_name: input.full_name,
        phone: input.phone || null,
        email: input.email || null,
      })
      .eq("id", input.patient_id)
      .select("id")
      .single();
    if (patientError || !patient) throw new Error("Your patient account could not be linked to this booking.");
  }

  const { data: appointment, error } = await supabaseAdmin
    .from("appointments")
    .insert({
      patient_id: patientId,
      doctor_id: doctorId,
      scheduled_at: slotToISO(input.date, input.slot),
      status: "scheduled",
      notes: input.notes || null,
      voice_note_path: input.voice_note_path || null,
    })
    .select("id, scheduled_at, doctors(full_name, specialty)")
    .single();
  if (error) throw new Error(error.message);

  const doctorName = (appointment.doctors as { full_name: string } | null)?.full_name ?? "Clinic doctor";

  // Queue the 2-hour-before reminder alongside the appointment record.
  const { reminderMessage } = await import("./reminders.server");
  await supabaseAdmin.from("appointment_reminders").insert({
    appointment_id: appointment.id,
    phone: input.phone || null,
    remind_at: new Date(new Date(appointment.scheduled_at).getTime() - 2 * 60 * 60 * 1000).toISOString(),
    message: reminderMessage(input.full_name, doctorName, appointment.scheduled_at),
    status: input.phone ? "pending" : "skipped",
  });

  return {
    id: appointment.id,
    date: input.date,
    time: formatSlot(input.slot),
    doctor: doctorName,
  };
}
