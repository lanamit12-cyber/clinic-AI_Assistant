export const SLOT_MINUTES = 30;

export const SESSIONS = [
  { label: "Morning", start: "10:30", end: "14:30" },
  { label: "Evening", start: "18:30", end: "22:00" },
] as const;

function toMinutes(hhmm: string) {
  const [h, m] = hhmm.split(":").map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
}

function toHHMM(mins: number) {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

/** All bookable 30-minute start times, e.g. "10:30" ... "21:30". */
export function allSlots(): string[] {
  const out: string[] = [];
  for (const s of SESSIONS) {
    for (let t = toMinutes(s.start); t + SLOT_MINUTES <= toMinutes(s.end); t += SLOT_MINUTES) {
      out.push(toHHMM(t));
    }
  }
  return out;
}

export function sessionOf(slot: string): string {
  const t = toMinutes(slot);
  return t < toMinutes("15:00") ? "Morning" : "Evening";
}

export function formatSlot(slot: string): string {
  const t = toMinutes(slot);
  const h24 = Math.floor(t / 60);
  const m = t % 60;
  const suffix = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${suffix}`;
}

/** Combine a yyyy-mm-dd date and a HH:mm slot into an ISO timestamp. */
export function slotToISO(date: string, slot: string): string {
  return new Date(`${date}T${slot}:00`).toISOString();
}

export function todayISODate(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
