import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { clinicHoursSchema } from "./clinic-hours";

export const getClinicHours = createServerFn({ method: "GET" }).handler(async () => {
  const { readClinicHours } = await import("./clinic-hours.server");
  return readClinicHours();
});
export const getAdminDashboard = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: allowed, error: roleError } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (roleError || !allowed) throw new Error("Clinic administrator access is required.");
    const [doctors, requests] = await Promise.all([
      context.supabase
        .from("doctors")
        .select("id, full_name, specialty, email, phone")
        .order("full_name"),
      context.supabase
        .from("receptionist_requests")
        .select("user_id, email, status, created_at")
        .eq("status", "pending")
        .order("created_at"),
    ]);
    if (doctors.error || requests.error)
      throw new Error("Clinic management data could not be loaded.");
    const { readClinicHours } = await import("./clinic-hours.server");
    return {
      doctors: doctors.data ?? [],
      requests: requests.data ?? [],
      sessions: await readClinicHours(),
    };
  });
export const saveClinicHours = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(clinicHoursSchema)
  .handler(async ({ data, context }) => {
    const { data: allowed, error: roleError } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (roleError || !allowed) throw new Error("Clinic administrator access is required.");
    const { error } = await context.supabase
      .from("clinic_hours")
      .upsert({ id: true, sessions: data });
    if (error) throw new Error("Clinic hours could not be saved.");
    return { sessions: data };
  });
export const adminReviewReceptionist = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ userId: z.string().uuid(), approve: z.boolean() }))
  .handler(async ({ data, context }) => {
    const { data: allowed, error: roleError } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (roleError || !allowed) throw new Error("Clinic administrator access is required.");
    const { error } = await context.supabase.rpc("review_receptionist_request", {
      target_user: data.userId,
      approve: data.approve,
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });
