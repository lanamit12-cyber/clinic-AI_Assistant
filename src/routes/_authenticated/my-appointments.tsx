import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CalendarDays, Plus } from "lucide-react";
import { cancelMyAppointment, getMyAppointments } from "@/lib/clinic.functions";

export const Route = createFileRoute("/_authenticated/my-appointments")({
  head: () => ({
    meta: [
      { title: "My Appointments — SmileCare Dental Clinic" },
      { name: "description", content: "View and cancel your upcoming dental appointments at SmileCare Dental Clinic." },
      { property: "og:title", content: "My Appointments — SmileCare Dental Clinic" },
      { property: "og:description", content: "View and cancel your upcoming dental appointments." },
    ],
  }),
  component: MyAppointmentsPage,
});

function MyAppointmentsPage() {
  const queryClient = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ["my-appointments"],
    queryFn: () => getMyAppointments(),
  });

  const appointments = data ?? [];

  async function cancel(id: string) {
    try {
      await cancelMyAppointment({ data: { id } });
      await queryClient.invalidateQueries({ queryKey: ["my-appointments"] });
      toast.success("Appointment cancelled");
    } catch {
      toast.error("Could not cancel that appointment");
    }
  }

  return (
    <div className="container mx-auto px-4 py-8 lg:px-8">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground">My appointments</h1>
          <p className="text-muted-foreground">Your visits at SmileCare Dental Clinic.</p>
        </div>
        <Button asChild>
          <Link to="/book">
            <Plus className="mr-1 h-4 w-4" /> Book a visit
          </Link>
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <CalendarDays className="h-5 w-5 text-primary" />
            Your visits
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="text-sm text-muted-foreground">Loading…</p>
          ) : appointments.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              You have no appointments yet. Tap “Book a visit” to talk to Siya or pick a time yourself.
            </p>
          ) : (
            <div className="divide-y divide-border">
              {appointments.map((appt: any) => {
                const when = new Date(appt.scheduled_at);
                const upcoming = when.getTime() > Date.now() && appt.status === "scheduled";
                return (
                  <div key={appt.id} className="flex flex-col gap-2 py-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <p className="font-medium text-foreground">
                        {when.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "Asia/Kolkata" })}
                        {" · "}
                        {when.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kolkata" })}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {appt.doctors?.full_name} &middot; {appt.doctors?.specialty}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-muted-foreground">
                        {appt.status}
                      </span>
                      {upcoming && (
                        <Button size="sm" variant="outline" onClick={() => cancel(appt.id)}>
                          Cancel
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
    </div>
  );
}
