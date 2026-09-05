import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { getAppointments, getPatients, getDoctors, createAppointment } from "@/lib/clinic.functions";
import { Plus, Calendar } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/appointments")({
  head: () => ({
    meta: [
      { title: "Appointments — Clinic Assistant" },
      { name: "description", content: "Schedule and manage clinic appointments." },
      { property: "og:title", content: "Appointments — Clinic Assistant" },
      { property: "og:description", content: "Schedule and manage clinic appointments." },
    ],
  }),
  loader: async ({ context }) => {
    await Promise.all([
      context.queryClient.ensureQueryData({ queryKey: ["appointments"], queryFn: () => getAppointments() }),
      context.queryClient.ensureQueryData({ queryKey: ["patients"], queryFn: () => getPatients() }),
      context.queryClient.ensureQueryData({ queryKey: ["doctors"], queryFn: () => getDoctors() }),
    ]);
  },
  component: AppointmentsPage,
});

function AppointmentsPage() {
  const { data: appointments, refetch: refetchAppointments } = useSuspenseQuery({
    queryKey: ["appointments"],
    queryFn: () => getAppointments(),
  });
  const { data: patients } = useSuspenseQuery({ queryKey: ["patients"], queryFn: () => getPatients() });
  const { data: doctors } = useSuspenseQuery({ queryKey: ["doctors"], queryFn: () => getDoctors() });
  const [open, setOpen] = useState(false);

  const handleCreate = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const payload = {
      patient_id: String(formData.get("patient_id")),
      doctor_id: String(formData.get("doctor_id")),
      scheduled_at: new Date(String(formData.get("scheduled_at"))).toISOString(),
      status: "scheduled" as const,
      notes: String(formData.get("notes")),
    };
    try {
      await createAppointment({ data: payload });
      toast.success("Appointment scheduled");
      setOpen(false);
      refetchAppointments();
    } catch (err: any) {
      toast.error(err.message || "Failed to schedule appointment");
    }
  };

  return (
    <div className="container mx-auto px-4 lg:px-8 py-8">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground">Appointments</h1>
          <p className="text-muted-foreground">Schedule and track patient visits.</p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="mr-2 h-4 w-4" /> New appointment
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>Schedule appointment</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleCreate} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="patient_id">Patient</Label>
                <Select name="patient_id" required>
                  <SelectTrigger>
                    <SelectValue placeholder="Select patient" />
                  </SelectTrigger>
                  <SelectContent>
                    {patients.map((p: any) => (
                      <SelectItem key={p.id} value={p.id}>{p.full_name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="doctor_id">Doctor</Label>
                <Select name="doctor_id" required>
                  <SelectTrigger>
                    <SelectValue placeholder="Select doctor" />
                  </SelectTrigger>
                  <SelectContent>
                    {doctors.map((d: any) => (
                      <SelectItem key={d.id} value={d.id}>{d.full_name} — {d.specialty}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="scheduled_at">Date & time</Label>
                <Input id="scheduled_at" name="scheduled_at" type="datetime-local" required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="notes">Notes</Label>
                <Input id="notes" name="notes" />
              </div>
              <Button type="submit" className="w-full">Schedule</Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Calendar className="h-5 w-5 text-primary" />
            Upcoming appointments
          </CardTitle>
        </CardHeader>
        <CardContent>
          {appointments.length === 0 ? (
            <p className="text-sm text-muted-foreground">No appointments scheduled.</p>
          ) : (
            <div className="divide-y divide-border">
              {appointments.map((appt: any) => (
                <div key={appt.id} className="py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                  <div>
                    <p className="font-medium text-foreground">{appt.patients?.full_name}</p>
                    <p className="text-sm text-muted-foreground">
                      {appt.doctors?.full_name} · {appt.doctors?.specialty}
                    </p>
                    <p className="text-xs text-muted-foreground">{appt.notes}</p>
                  </div>
                  <div className="flex items-center gap-3 text-sm">
                    <span className="text-muted-foreground">
                      {new Date(appt.scheduled_at).toLocaleString()}
                    </span>
                    <StatusBadge status={appt.status} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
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
