import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

async function requireReminderAccess(userId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin.from("user_roles").select("role").eq("user_id", userId);
  const allowed = (data ?? []).some((row) => ["admin", "staff", "receptionist"].includes(row.role));
  if (!allowed) throw new Error("You do not have permission to manage reminders.");
}

export const getReminders = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireReminderAccess(context.userId);
    const { listReminders } = await import("./reminders.server");
    return listReminders();
  });

export const refreshReminders = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireReminderAccess(context.userId);
    const { queueDueReminders } = await import("./reminders.server");
    return queueDueReminders();
  });

export const markReminder = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) =>
    z.object({ id: z.string(), status: z.enum(["pending", "sent", "failed"]) }).parse(data),
  )
  .handler(async ({ data, context }) => {
    await requireReminderAccess(context.userId);
    const { setReminderStatus } = await import("./reminders.server");
    return setReminderStatus(data.id, data.status);
  });
