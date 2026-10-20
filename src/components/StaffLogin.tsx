import { Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Stethoscope, UserRoundCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import type { ClinicRole } from "@/lib/access";

type StaffLoginProps = { role: "doctor" | "receptionist" | "admin" };

export function StaffLogin({ role }: StaffLoginProps) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [isLoading, setIsLoading] = useState(false);
  const [loginError, setLoginError] = useState("");
  const isDoctor = role === "doctor";

  useEffect(() => {
    let active = true;
    supabase.auth
      .getUser()
      .then(async ({ data }) => {
        if (!data.user) return;
        const [{ data: rows, error }, { data: profile, error: profileError }] = await Promise.all([
          supabase.from("user_roles").select("role").eq("user_id", data.user.id),
          supabase.from("profiles").select("doctor_id").eq("id", data.user.id).maybeSingle(),
        ]);
        if (!active) return;
        if (error || profileError) {
          setLoginError("Your clinic access couldn't be checked. Please try signing in again.");
          return;
        }
        const roles = (rows ?? []).map((row) => row.role as ClinicRole);
        if (role === "doctor" && roles.includes("doctor") && !profile?.doctor_id) {
          setLoginError(
            "This doctor account is not linked to a doctor profile. Reception must link it before access is available.",
          );
          return;
        }
        if (roles.includes(role) || roles.includes("admin"))
          navigate({
            to:
              role === "admin"
                ? "/admin"
                : role === "doctor" && roles.includes("doctor")
                  ? "/doctor-portal"
                  : "/dashboard",
            replace: true,
          });
      })
      .catch(() => {
        if (active) setLoginError("The sign-in service couldn't be reached. Please try again.");
      });
    return () => {
      active = false;
    };
  }, [navigate, role]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsLoading(true);
    setLoginError("");
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email")).trim();
    const password = String(form.get("password"));
    try {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });

      if (error || !data.user) {
        setIsLoading(false);
        setLoginError(error?.message ?? "Sign in failed");
        toast.error(error?.message ?? "Sign in failed");
        return;
      }

      const [{ data: roleRows, error: roleError }, { data: profile, error: profileError }] =
        await Promise.all([
          supabase.from("user_roles").select("role").eq("user_id", data.user.id),
          supabase.from("profiles").select("doctor_id").eq("id", data.user.id).maybeSingle(),
        ]);
      if (roleError || profileError)
        throw new Error("Your clinic access couldn't be checked. Please try again.");
      const roles = (roleRows ?? []).map((row) => row.role as ClinicRole);
      const allowed = roles.includes(role) || roles.includes("admin");
      const linkedDoctor = !isDoctor || roles.includes("admin") || Boolean(profile?.doctor_id);

      if (!allowed || !linkedDoctor) {
        await supabase.auth.signOut();
        setIsLoading(false);
        setLoginError(
          !allowed
            ? `This account does not have ${role} access.`
            : "This doctor account is not linked to a doctor profile.",
        );
        toast.error(
          !allowed
            ? `This account does not have ${role} access.`
            : "This doctor account is not linked to a doctor profile.",
        );
        return;
      }

      await queryClient.cancelQueries();
      queryClient.clear();
      await navigate({
        to:
          role === "admin"
            ? "/admin"
            : isDoctor && roles.includes("doctor")
              ? "/doctor-portal"
              : "/dashboard",
        replace: true,
      });
    } catch (error) {
      setLoginError(
        error instanceof Error ? error.message : "Sign in couldn't finish. Please try again.",
      );
    } finally {
      setIsLoading(false);
    }
  }

  const Icon = isDoctor ? Stethoscope : UserRoundCheck;
  return (
    <div className="flex flex-1 items-center justify-center px-4 py-12">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="mx-auto mb-2 flex h-11 w-11 items-center justify-center rounded-md bg-primary/10 text-primary">
            <Icon className="h-5 w-5" />
          </div>
          <CardTitle className="text-2xl">
            {role === "admin"
              ? "Clinic admin sign in"
              : isDoctor
                ? "Doctor sign in"
                : "Receptionist sign in"}
          </CardTitle>
          <CardDescription>
            {isDoctor
              ? "Open your personal patient and appointment list."
              : "Manage clinic appointments, patients, reminders, and exports."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loginError && (
            <p role="alert" className="mb-4 text-sm text-destructive">
              {loginError}
            </p>
          )}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor={`${role}-email`}>Work email</Label>
              <Input id={`${role}-email`} name="email" type="email" autoComplete="email" required />
            </div>
            <div className="space-y-2">
              <Label htmlFor={`${role}-password`}>Password</Label>
              <Input
                id={`${role}-password`}
                name="password"
                type="password"
                autoComplete="current-password"
                required
                minLength={6}
              />
            </div>
            <Button type="submit" className="w-full" disabled={isLoading}>
              {isLoading ? "Signing in…" : `Sign in as ${role}`}
            </Button>
          </form>
          <Button asChild variant="ghost" className="mt-2 w-full">
            <Link to="/forgot-password">Forgot password?</Link>
          </Button>
          {role === "receptionist" && (
            <Button asChild variant="outline" className="mt-4 w-full">
              <Link to="/receptionist-signup">Create receptionist account</Link>
            </Button>
          )}
          <div className="mt-5 flex items-center justify-center gap-3 text-sm">
            <Link
              to={isDoctor ? "/auth/receptionist" : "/auth/doctor"}
              className="text-primary hover:underline"
            >
              {isDoctor ? "Receptionist sign in" : "Doctor sign in"}
            </Link>
            <span className="text-muted-foreground">·</span>
            <Link to="/auth" className="text-primary hover:underline">
              Patient sign in
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
