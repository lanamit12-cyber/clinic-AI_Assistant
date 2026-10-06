import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const requestReceptionistAccess = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: identity, error: identityError } = await context.supabase.auth.getUser();
    if (identityError || !identity.user?.email || !identity.user.email_confirmed_at) throw new Error("Confirm your email before requesting clinic access.");
    const { data: roles, error: roleError } = await context.supabase.from("user_roles").select("role").eq("user_id", context.userId);
    if (roleError) throw new Error(roleError.message);
    if (roles?.some((row) => ["admin", "staff", "receptionist"].includes(row.role))) return { status: "approved" as const };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("receptionist_requests").upsert({ user_id: context.userId, email: identity.user.email }, { onConflict: "user_id", ignoreDuplicates: true });
    if (error) throw new Error(error.message);
    const { data: request, error: readError } = await context.supabase.from("receptionist_requests").select("status").eq("user_id", context.userId).single();
    if (readError) throw new Error(readError.message);
    return { status: request.status };
  });

export const getReceptionistRequests = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: roles, error: roleError } = await context.supabase.from("user_roles").select("role").eq("user_id", context.userId);
    if (roleError || !roles?.some((row) => ["admin", "staff", "receptionist"].includes(row.role))) throw new Error("Clinic approval access required.");
    const { data, error } = await context.supabase.from("receptionist_requests").select("user_id, email, status, created_at").eq("status", "pending").order("created_at");
    if (error) throw new Error(error.message);
    return data;
  });

export const reviewReceptionistRequest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ userId: z.string().uuid(), approve: z.boolean() }))
  .handler(async ({ context, data }) => {
    const { error } = await context.supabase.rpc("review_receptionist_request", { target_user: data.userId, approve: data.approve });
    if (error) throw new Error(error.message);
    return { ok: true };
  });