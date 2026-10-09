import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const Route = createFileRoute("/forgot-password")({
  head: () => ({ meta: [
    { title: "Recover Your Login — GlowCare Skin Clinic" },
    { name: "description", content: "Request a secure password reset for your existing GlowCare account." },
    { property: "og:title", content: "Recover Your Login — GlowCare Skin Clinic" },
    { property: "og:description", content: "Recover your GlowCare login without changing appointments or clinic access." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  component: ForgotPassword,
});

function ForgotPassword() {
  const [pending, setPending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const email = String(new FormData(event.currentTarget).get("email")).trim();
    setPending(true); setError("");
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/reset-password` });
      if (error) throw error;
      setSent(true);
    } catch (error) { setError(error instanceof Error ? error.message : "Could not send the reset email."); }
    finally { setPending(false); }
  }
  return <div className="flex flex-1 items-center justify-center px-4 py-12"><Card className="w-full max-w-md">
    <CardHeader><CardTitle>Recover your login</CardTitle></CardHeader>
    <CardContent className="space-y-4">
      {sent ? <p role="status" className="text-sm text-muted-foreground">If an account exists for this email, a password reset link has been requested. Check your inbox and spam folder.</p> : <form onSubmit={submit} className="space-y-4">
        <div className="space-y-2"><Label htmlFor="recovery-email">Account email</Label><Input id="recovery-email" name="email" type="email" autoComplete="email" required /></div>
        <Button className="w-full" disabled={pending}>{pending ? "Sending…" : "Send password reset link"}</Button>
      </form>}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <Button asChild variant="outline" className="w-full"><Link to="/clinic-login">Back to clinic sign in</Link></Button>
      <Button asChild variant="ghost" className="w-full"><Link to="/auth">Patient sign in</Link></Button>
    </CardContent>
  </Card></div>;
}