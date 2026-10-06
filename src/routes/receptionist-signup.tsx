import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ShieldCheck, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { requestReceptionistAccess } from "@/lib/receptionist.functions";

export const Route = createFileRoute("/receptionist-signup")({
  head: () => ({ meta: [
    { title: "Create Receptionist Account — GlowCare Skin Clinic" },
    { name: "description", content: "Register your own GlowCare receptionist account and request secure clinic access." },
    { property: "og:title", content: "Create Receptionist Account — GlowCare Skin Clinic" },
    { property: "og:description", content: "Email registration and clinic approval for GlowCare reception." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: ReceptionistSignup,
});

function ReceptionistSignup() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<"signup" | "signin">("signup");
  const [busy, setBusy] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const [status, setStatus] = useState("");
  useEffect(() => { void supabase.auth.getUser().then(({ data }) => setSignedIn(Boolean(data.user))); }, []);
  async function requestAccess() {
    setBusy(true);
    try {
      const result = await requestReceptionistAccess();
      if (result.status === "approved") { await navigate({ to: "/dashboard" }); return; }
      setStatus(result.status === "rejected" ? "Your request was declined. Contact the clinic manager." : "Your request is awaiting clinic approval. Once approved, use receptionist sign in.");
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not request access."); }
    finally { setBusy(false); }
  }
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email")).trim();
    const password = String(form.get("password"));
    if (mode === "signup" && password !== String(form.get("confirmPassword"))) { toast.error("Passwords do not match."); return; }
    setBusy(true);
    try {
      if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin } });
        if (error) throw error;
        if (!data.session) { setStatus("Check your email to confirm your account. Then return here and sign in to request receptionist access."); setMode("signin"); return; }
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      }
      setSignedIn(true);
      await requestAccess();
    } catch (error) { toast.error(error instanceof Error ? error.message : "Registration failed."); }
    finally { setBusy(false); }
  }
  return <div className="mx-auto max-w-md px-5 py-12">
    <Sparkles className="mb-4 h-8 w-8 text-primary" />
    <p className="mb-2 text-sm font-semibold text-primary">GlowCare Skin Clinic · Reception</p>
    <h1 className="text-3xl font-semibold">{mode === "signup" ? "Create your receptionist account" : "Request receptionist access"}</h1>
    <p className="mt-3 text-sm text-muted-foreground">Clinic approval is required before you can access patient records.</p>
    {status && <div role="status" className="mt-6 flex gap-3 rounded-md border border-border bg-secondary p-4 text-sm"><ShieldCheck className="h-5 w-5 shrink-0 text-primary" />{status}</div>}
    {signedIn ? <Button className="mt-6 w-full" disabled={busy} onClick={requestAccess}>{busy ? "Checking…" : "Request access / Check status"}</Button> : <form onSubmit={submit} className="mt-6 space-y-4">
      <div className="space-y-2"><Label htmlFor="reception-email">Work email</Label><Input id="reception-email" name="email" type="email" autoComplete="email" required /></div>
      <div className="space-y-2"><Label htmlFor="reception-password">Password</Label><Input id="reception-password" name="password" type="password" autoComplete={mode === "signup" ? "new-password" : "current-password"} required minLength={8} /></div>
      {mode === "signup" && <div className="space-y-2"><Label htmlFor="reception-confirm">Confirm password</Label><Input id="reception-confirm" name="confirmPassword" type="password" autoComplete="new-password" required minLength={8} /></div>}
      <Button className="w-full" type="submit" disabled={busy}>{busy ? "Please wait…" : mode === "signup" ? "Create receptionist account" : "Sign in and request access"}</Button>
      <Button className="w-full" type="button" variant="ghost" onClick={() => setMode(mode === "signup" ? "signin" : "signup")}>{mode === "signup" ? "Already registered? Sign in to request access" : "Create a new account"}</Button>
    </form>}
    <div className="mt-6 flex flex-wrap gap-4 text-sm"><Link to="/auth/receptionist" className="text-primary hover:underline">Receptionist sign in</Link><Link to="/clinic-login" className="text-primary hover:underline">Clinic login</Link></div>
  </div>;
}