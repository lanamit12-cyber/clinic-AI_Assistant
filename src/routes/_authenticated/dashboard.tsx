import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useSuspenseQuery, useQueryClient } from "@tanstack/react-query";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";
import { updateAppointmentStatus } from "@/lib/clinic.functions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { getDashboardStats } from "@/lib/clinic.functions";
import { Calendar, Users, Stethoscope, Clock, ArrowRight, UserRound } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({
    meta: [
      { title: "Daily Clinic Dashboard — GlowCare" },
      { name: "description", content: "GlowCare's secure daily appointment lists for doctors and reception staff." },
      { property: "og:title", content: "Daily Clinic Dashboard — GlowCare" },
      { property: "og:description", content: "GlowCare's secure daily appointment lists for doctors and reception staff." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: async ({ context }) => {
    await context.queryClient.ensureQueryData({
      queryKey: ["dashboard-stats"],
      queryFn: () => getDashboardStats(),
    });
  },
  component: DashboardPage,
});

function DashboardPage() {
  const queryClient = useQueryClient();
  const { data } = useSuspenseQuery({
    queryKey: ["dashboard-stats"],
    queryFn: () => getDashboardStats(),
  });
  const [doctorFilter, setDoctorFilter] = useState<string>("all");
  const isDoctor = data.roles.includes("doctor");

  useEffect(() => {
    const channel = supabase
      .channel("clinic-dashboard-appointments")
      .on("postgres_changes", { event: "*", schema: "public", table: "appointments" }, () => {
        void queryClient.invalidateQueries({ queryKey: ["dashboard-stats"] });
      })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [queryClient]);

  const stats = [
    { label: "Patients", value: data.patientsCount, icon: Users, href: "/patients" },
    { label: "Doctors", value: data.doctorsCount, icon: Stethoscope, href: "/doctors" },
    { label: "Appointments", value: data.appointmentsCount, icon: Calendar, href: "/appointments" },
  ];

  const doctorNames: string[] = Array.from(
    new Set((data.todayAppointments as any[]).map((a) => a.doctors?.full_name).filter(Boolean)),
  );
  const todays = (data.todayAppointments as any[]).filter(
    (a) => doctorFilter === "all" || a.doctors?.full_name === doctorFilter,
  );

  async function setStatus(id: string, status: "scheduled" | "completed" | "cancelled") {
    try {
      await updateAppointmentStatus({ data: { id, status } });
      await queryClient.invalidateQueries({ queryKey: ["dashboard-stats"] });
    } catch {
      toast.error("Could not update this appointment");
    }
  }

  return (
    <div className="container mx-auto px-4 lg:px-8 py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight text-foreground">{isDoctor ? "My daily list" : "Clinic dashboard"}</h1>
        <p className="text-muted-foreground">{isDoctor ? "Your patients and appointments for today." : "Appointments grouped by doctor for today."}</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 mb-8">
        {stats.map((stat) => (
          <Card key={stat.label} className="transition-shadow hover:shadow-md">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">{stat.label}</CardTitle>
              <stat.icon className="h-4 w-4 text-primary" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stat.value}</div>
              <Button asChild variant="link" className="px-0 text-xs text-primary">
                <Link to={stat.href}>
                  View all <ArrowRight className="ml-1 h-3 w-3" />
                </Link>
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle className="flex items-center gap-2 text-lg">
            <Clock className="h-5 w-5 text-primary" />
            Today's appointments ({todays.length})
          </CardTitle>
          {!isDoctor && doctorNames.length > 0 && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setDoctorFilter("all")}
                className={`rounded-full px-3 py-1 text-xs font-medium ${doctorFilter === "all" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}
              >
                All doctors
              </button>
              {doctorNames.map((name) => (
                <button
                  key={name}
                  type="button"
                  onClick={() => setDoctorFilter(name)}
                  className={`rounded-full px-3 py-1 text-xs font-medium ${doctorFilter === name ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}
                >
                  {name}
                </button>
              ))}
            </div>
          )}
        </CardHeader>
        <CardContent>
          {todays.length === 0 ? (
            <p className="text-sm text-muted-foreground">No appointments scheduled for today.</p>
          ) : (
            <div className="divide-y divide-border">
              {todays.map((appt: any) => {
                const attended = appt.status === "completed";
                return (
                <div key={appt.id} className="py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                  <div className="flex items-start gap-3">
                    <Checkbox
                      className="mt-1"
                      checked={attended}
                      aria-label={`Mark ${appt.patients?.full_name} as attended`}
                      onCheckedChange={(checked) => setStatus(appt.id, checked ? "completed" : "scheduled")}
                    />
                    <div>
                    <p className={`font-medium text-foreground ${attended ? "line-through text-muted-foreground" : ""}`}>{appt.patients?.full_name}</p>
                    <p className={`text-sm text-muted-foreground ${attended ? "line-through" : ""}`}>
                      {appt.doctors?.full_name} &middot; {appt.doctors?.specialty}
                    </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 text-sm">
                    <span className="text-muted-foreground">
                      {new Date(appt.scheduled_at).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kolkata" })}
                    </span>
                    <StatusBadge status={appt.status} />
                    {appt.status !== "cancelled" && (
                      <Button size="sm" variant="ghost" onClick={() => setStatus(appt.id, "cancelled")}>
                        No-show
                      </Button>
                    )}
                  </div>
                </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {!isDoctor && doctorFilter === "all" && doctorNames.length > 0 && (
        <div className="mt-6 grid gap-4 lg:grid-cols-2">
          {doctorNames.map((name) => {
            const list = (data.todayAppointments as any[]).filter((appointment) => appointment.doctors?.full_name === name);
            return (
              <Card key={name}>
                <CardHeader><CardTitle className="flex items-center gap-2 text-base"><UserRound className="h-4 w-4 text-primary" />{name} · {list.length}</CardTitle></CardHeader>
                <CardContent className="space-y-3">
                  {list.map((appointment) => (
                    <div key={appointment.id} className="flex items-center justify-between border-b border-border pb-3 text-sm last:border-0 last:pb-0">
                      <span className={appointment.status === "completed" ? "line-through text-muted-foreground" : "font-medium"}>{appointment.patients?.full_name}</span>
                      <span className="text-muted-foreground">{new Date(appointment.scheduled_at).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kolkata" })}</span>
                    </div>
                  ))}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    scheduled: "bg-primary/10 text-primary",
    completed: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400",
    cancelled: "bg-destructive/10 text-destructive",
  };
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${styles[status] ?? "bg-muted text-muted-foreground"}`}>
      {status}
    </span>
  );
}
