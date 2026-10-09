import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const Route = createFileRoute("/reset-password")({
  head: () => ({ meta: [
    { title: "Set a New Password — GlowCare Skin Clinic" },
    { name: "description", content: "Securely set a new password using your GlowCare recovery email." },
    { property: "og:title", content: "Set a New Password — GlowCare Skin Clinic" },
    { property: "og:description", content: "Reset your password and return to GlowCare sign in." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }), component: ResetPassword,
});

function ResetPassword() {
  const [valid, setValid] = useState(false);
  const [pending, setPending] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    const recovery = new URLSearchParams(window.location.hash.slice(1)).get("type") === "recovery";
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (active && event === "PASSWORD_RECOVERY" && session) setValid(true);
    });
    if (recovery) void supabase.auth.getUser().then(({ data, error }) => { if (active && data.user && !error) setValid(true); });
    return () => { active = false; subscription.unsubscribe(); };
  }, []);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!valid) return;
    const form = new FormData(event.currentTarget);
    const password = String(form.get("password"));
    if (password !== String(form.get("confirm"))) { setError("Passwords do not match."); return; }
    setPending(true); setError("");
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      await supabase.auth.signOut();
      setDone(true);
    } catch (error) { setError(error instanceof Error ? error.message : "Could not reset your password."); }
    finally { setPending(false); }
  }
  return <div className="flex flex-1 items-center justify-center px-4 py-12"><Card className="w-full max-w-md">
    <CardHeader><CardTitle>{done ? "Password updated" : "Set a new password"}</CardTitle></CardHeader>
    <CardContent className="space-y-4">
      {done ? <><p role="status" className="text-sm text-muted-foreground">Your appointments and clinic access are unchanged. Sign in with your new password.</p><Button asChild className="w-full"><Link to="/clinic-login">Clinic sign in</Link></Button><Button asChild variant="outline" className="w-full"><Link to="/auth">Patient sign in</Link></Button></> : valid ? <form onSubmit={submit} className="space-y-4">
        <div className="space-y-2"><Label htmlFor="new-password">New password</Label><Input id="new-password" name="password" type="password" autoComplete="new-password" minLength={8} required /></div>
        <div className="space-y-2"><Label htmlFor="confirm-password">Confirm password</Label><Input id="confirm-password" name="confirm" type="password" autoComplete="new-password" minLength={8} required /></div>
        <Button className="w-full" disabled={pending}>{pending ? "Updating…" : "Update password"}</Button>
      </form> : <><p role="status" className="text-sm text-muted-foreground">Open the password reset link from your email. If it has expired, request a new link.</p><Button asChild className="w-full"><Link to="/forgot-password">Request a reset link</Link></Button></>}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </CardContent>
  </Card></div>;
}