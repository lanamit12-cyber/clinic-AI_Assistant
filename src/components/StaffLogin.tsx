import { Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Stethoscope, UserRoundCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import type { ClinicRole } from "@/lib/access";

type StaffLoginProps = { role: "doctor" | "receptionist" };

export function StaffLogin({ role }: StaffLoginProps) {
  const navigate = useNavigate();
  const [isLoading, setIsLoading] = useState(false);
  const isDoctor = role === "doctor";

  useEffect(() => {
    supabase.auth.getUser().then(async ({ data }) => {
      if (!data.user) return;
      const { data: rows } = await supabase.from("user_roles").select("role").eq("user_id", data.user.id);
      const roles = (rows ?? []).map((row) => row.role as ClinicRole);
      if (roles.includes(role) || roles.includes("admin")) navigate({ to: role === "doctor" && roles.includes("doctor") ? "/doctor-portal" : "/dashboard", replace: true });
    });
  }, [navigate, role]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsLoading(true);
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email"));
    const password = String(form.get("password"));
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });

    if (error || !data.user) {
      setIsLoading(false);
      toast.error(error?.message ?? "Sign in failed");
      return;
    }

    const [{ data: roleRows }, { data: profile }] = await Promise.all([
      supabase.from("user_roles").select("role").eq("user_id", data.user.id),
      supabase.from("profiles").select("doctor_id").eq("id", data.user.id).maybeSingle(),
    ]);
    const roles = (roleRows ?? []).map((row) => row.role as ClinicRole);
    const allowed = roles.includes(role) || roles.includes("admin");
    const linkedDoctor = !isDoctor || roles.includes("admin") || Boolean(profile?.doctor_id);

    if (!allowed || !linkedDoctor) {
      await supabase.auth.signOut();
      setIsLoading(false);
      toast.error(
        !allowed
          ? `This account does not have ${isDoctor ? "doctor" : "receptionist"} access.`
          : "This doctor account is not linked to a doctor profile.",
      );
      return;
    }

    navigate({ to: isDoctor && roles.includes("doctor") ? "/doctor-portal" : "/dashboard", replace: true });
  }

  const Icon = isDoctor ? Stethoscope : UserRoundCheck;
  return (
    <div className="flex flex-1 items-center justify-center px-4 py-12">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="mx-auto mb-2 flex h-11 w-11 items-center justify-center rounded-md bg-primary/10 text-primary">
            <Icon className="h-5 w-5" />
          </div>
          <CardTitle className="text-2xl">{isDoctor ? "Doctor sign in" : "Receptionist sign in"}</CardTitle>
          <CardDescription>
            {isDoctor ? "Open your personal patient and appointment list." : "Manage clinic appointments, patients, reminders, and exports."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor={`${role}-email`}>Work email</Label>
              <Input id={`${role}-email`} name="email" type="email" autoComplete="email" required />
            </div>
            <div className="space-y-2">
              <Label htmlFor={`${role}-password`}>Password</Label>
              <Input id={`${role}-password`} name="password" type="password" autoComplete="current-password" required minLength={6} />
            </div>
            <Button type="submit" className="w-full" disabled={isLoading}>
              {isLoading ? "Signing in…" : `Sign in as ${isDoctor ? "doctor" : "receptionist"}`}
            </Button>
          </form>
          <Button asChild variant="ghost" className="mt-2 w-full"><Link to="/forgot-password">Forgot password?</Link></Button>
          {!isDoctor && <Button asChild variant="outline" className="mt-4 w-full"><Link to="/receptionist-signup">Create receptionist account</Link></Button>}
          <div className="mt-5 flex items-center justify-center gap-3 text-sm">
            <Link to={isDoctor ? "/auth/receptionist" : "/auth/doctor"} className="text-primary hover:underline">
              {isDoctor ? "Receptionist sign in" : "Doctor sign in"}
            </Link>
            <span className="text-muted-foreground">·</span>
            <Link to="/auth" className="text-primary hover:underline">Patient sign in</Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
