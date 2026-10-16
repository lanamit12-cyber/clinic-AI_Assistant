import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const VAPI_ASSISTANT_ID = "486d0c81-9420-49af-9938-b2e604e16ac9";

/** Returns Vapi's browser-safe public key only to signed-in patients. */
export const getVapiConfig = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: role } = await context.supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", context.userId)
      .eq("role", "patient")
      .maybeSingle();
    if (!role) throw new Error("Voice calls are available to patient accounts only.");
    const publicKey = process.env["VAPI_PUBLIC_KEY"];
    if (!publicKey) throw new Error("The clinic voice agent is not configured yet.");
    return { publicKey, assistantId: VAPI_ASSISTANT_ID };
  });
