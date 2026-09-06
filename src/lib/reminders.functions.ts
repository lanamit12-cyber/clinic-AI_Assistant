import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

export const getReminders = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async () => {
    const { listReminders } = await import("./reminders.server");
    return listReminders();
  });

export const refreshReminders = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async () => {
    const { queueDueReminders } = await import("./reminders.server");
    return queueDueReminders();
  });

export const markReminder = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) =>
    z.object({ id: z.string(), status: z.enum(["pending", "sent", "failed"]) }).parse(data),
  )
  .handler(async ({ data }) => {
    const { setReminderStatus } = await import("./reminders.server");
    return setReminderStatus(data.id, data.status);
  });
