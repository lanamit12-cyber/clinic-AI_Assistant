import { createServerOnlyFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { clinicHoursSchema } from "./clinic-hours";
import { SESSIONS } from "./slots";

export const readClinicHours = createServerOnlyFn(async () => {
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) throw new Error("Clinic hours are temporarily unavailable.");
  const client = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        const headers = new Headers(init?.headers);
        if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`)
          headers.delete("Authorization");
        headers.set("apikey", key);
        return fetch(input, { ...init, headers });
      },
    },
  });
  const { data, error } = await client
    .from("clinic_hours")
    .select("sessions")
    .eq("id", true)
    .maybeSingle();
  if (error) throw new Error("Clinic hours could not be loaded.");
  return clinicHoursSchema.parse(data?.sessions ?? SESSIONS);
});
