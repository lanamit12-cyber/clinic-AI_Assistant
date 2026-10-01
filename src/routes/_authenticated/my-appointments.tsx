import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CalendarDays, Plus, Clock3, CheckCircle2, UserRound } from "lucide-react";
import { cancelMyAppointment, getMyAccount, getMyAppointments } from "@/lib/clinic.functions";
import { VoiceAssistant } from "@/components/VoiceAssistant";
import { PatientPortalAccess } from "@/components/PatientPortalAccess";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/my-appointments")({
  head: () => ({
    meta: [
      { title: "Patient Portal — GlowCare Skin Clinic" },
      { name: "description", content: "View, book, and manage your GlowCare skin clinic appointments." },
      { property: "og:title", content: "Patient Portal — GlowCare Skin Clinic" },
      { property: "og:description", content: "Your private GlowCare appointment portal." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: MyAppointmentsPage,
});

function MyAppointmentsPage() {
  const queryClient = useQueryClient();
  const accountQuery = useQuery({
    queryKey: ["my-account"],
    queryFn: () => getMyAccount(),
  });
  const { data, isLoading } = useQuery({
    queryKey: ["my-appointments"],
    queryFn: () => getMyAppointments(),
  });

  useEffect(() => {
    const channel = supabase
      .channel("patient-portal-appointments")
      .on("postgres_changes", { event: "*", schema: "public", table: "appointments" }, () => {
        void queryClient.invalidateQueries({ queryKey: ["my-appointments"] });
      })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [queryClient]);

  const appointments = data ?? [];
  const now = Date.now();
  const upcoming = appointments.filter((appointment) =>
    appointment.status === "scheduled" && new Date(appointment.scheduled_at).getTime() > now,
  );
  const history = appointments.filter((appointment) =>
    appointment.status !== "scheduled" || new Date(appointment.scheduled_at).getTime() <= now,
  );

  async function cancel(id: string) {
    try {
      await cancelMyAppointment({ data: { id } });
      await queryClient.invalidateQueries({ queryKey: ["my-appointments"] });
      toast.success("Appointment cancelled");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not cancel that appointment");
    }
  }

  return (
    <div className="container mx-auto px-4 py-8 lg:px-8">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mb-1 text-sm font-medium text-primary">Patient portal</p>
          <h1 className="text-3xl font-bold tracking-tight text-foreground">
            Welcome{accountQuery.data?.profile?.full_name ? `, ${accountQuery.data.profile.full_name}` : ""}
          </h1>
          <p className="text-muted-foreground">View and manage your GlowCare visits privately.</p>
        </div>
        <Button asChild>
          <Link to="/book">
             <Plus className="mr-1 h-4 w-4" /> Voice Chat Bot
          </Link>
        </Button>
      </div>

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="flex items-center gap-3 p-5">
            <UserRound className="h-5 w-5 text-primary" />
            <div><p className="text-xs text-muted-foreground">Signed in as</p><p className="truncate text-sm font-medium">{accountQuery.data?.profile?.email ?? "Patient"}</p></div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-3 p-5">
            <Clock3 className="h-5 w-5 text-primary" />
            <div><p className="text-xs text-muted-foreground">Upcoming</p><p className="text-lg font-semibold">{upcoming.length}</p></div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-3 p-5">
            <CheckCircle2 className="h-5 w-5 text-primary" />
            <div><p className="text-xs text-muted-foreground">Previous visits</p><p className="text-lg font-semibold">{history.length}</p></div>
          </CardContent>
        </Card>
      </div>

      <div className="space-y-6">
        <AppointmentSection title="Upcoming appointments" appointments={upcoming} loading={isLoading} empty="You have no upcoming appointments." onCancel={cancel} />
        <AppointmentSection title="Appointment history" appointments={history} loading={isLoading} empty="Your completed and cancelled visits will appear here." />
        <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
          <VoiceAssistant onBooked={() => { void queryClient.invalidateQueries({ queryKey: ["my-appointments"] }); }} />
          <PatientPortalAccess compact />
        </div>
      </div>
    </div>
  );
}

type Appointment = Awaited<ReturnType<typeof getMyAppointments>>[number];

function AppointmentSection({
  title,
  appointments,
  loading,
  empty,
  onCancel,
}: {
  title: string;
  appointments: Appointment[];
  loading: boolean;
  empty: string;
  onCancel?: (id: string) => void;
}) {
  return (
    <Card>
      <CardHeader><CardTitle className="flex items-center gap-2 text-lg"><CalendarDays className="h-5 w-5 text-primary" />{title}</CardTitle></CardHeader>
      <CardContent>
        {loading ? <p className="text-sm text-muted-foreground">Loading…</p> : appointments.length === 0 ? (
          <p className="text-sm text-muted-foreground">{empty}</p>
        ) : (
          <div className="divide-y divide-border">
            {appointments.map((appointment) => {
              const when = new Date(appointment.scheduled_at);
              return (
                <div key={appointment.id} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="font-medium text-foreground">
                      {when.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" })}
                      {" · "}{when.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kolkata" })}
                    </p>
                    <p className="text-sm text-muted-foreground">{appointment.doctors?.full_name} &middot; {appointment.doctors?.specialty}</p>
                    {appointment.notes && <p className="mt-1 text-sm text-muted-foreground">Purpose: {appointment.notes}</p>}
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium capitalize text-muted-foreground">{appointment.status}</span>
                    {onCancel && <Button size="sm" variant="outline" onClick={() => onCancel(appointment.id)}>Cancel</Button>}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
