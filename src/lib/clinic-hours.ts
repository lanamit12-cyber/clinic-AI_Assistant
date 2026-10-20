import { z } from "zod";
import { formatSlot } from "./slots";

const time = z.string().regex(/^([01]\d|2[0-3]):(00|30)$/);
export const clinicHoursSchema = z
  .array(z.object({ label: z.enum(["Morning", "Evening"]), start: time, end: time }))
  .max(2)
  .superRefine((sessions, ctx) => {
    const labels = new Set<string>();
    sessions.forEach((session, i) => {
      if (
        session.start >= session.end ||
        (i > 0 && session.start < (sessions[i - 1]?.end ?? "")) ||
        labels.has(session.label)
      ) {
        ctx.addIssue({
          code: "custom",
          message:
            "Choose distinct, non-overlapping sessions with closing time after opening time.",
        });
      }
      labels.add(session.label);
    });
  });
export type ClinicSession = z.infer<typeof clinicHoursSchema>[number];
export function hoursSummary(sessions: ClinicSession[]) {
  return sessions.length
    ? sessions.map((s) => `${formatSlot(s.start)}–${formatSlot(s.end)}`).join(" and ") + " (IST)"
    : "Closed; no appointment slots available";
}
