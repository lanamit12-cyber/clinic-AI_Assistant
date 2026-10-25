import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import {
  getAppointments,
  getPatients,
  getDoctors,
  getMyAccess,
  createAppointment,
  updateAppointmentStatus,
} from "@/lib/clinic.functions";
import { Plus, Calendar, Download } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/appointments")({
  head: () => ({
    meta: [
      { title: "Appointments — Clinic Assistant" },
      { name: "description", content: "Schedule, attend and export clinic appointments." },
      { property: "og:title", content: "Appointments — Clinic Assistant" },
      { property: "og:description", content: "Schedule, attend and export clinic appointments." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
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
  const [filter, setFilter] = useState<"all" | "scheduled" | "completed" | "cancelled">("all");
  const [doctorFilter, setDoctorFilter] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [pendingId, setPendingId] = useState<string | null>(null);
  const { data: access } = useSuspenseQuery({ queryKey: ["my-access"], queryFn: () => getMyAccess() });
  const canManageClinic = access.roles.some((role) => ["admin", "staff", "receptionist"].includes(role));

  const visible = useMemo(() => {
    return (appointments as any[]).filter((a) => {
      const matchStatus = filter === "all" || a.status === filter;
      const matchDoctor = doctorFilter === "all" || a.doctors?.full_name === doctorFilter;
      const term = search.trim().toLowerCase();
      const matchSearch =
        !term ||
        (a.patients?.full_name ?? "").toLowerCase().includes(term) ||
        (a.doctors?.full_name ?? "").toLowerCase().includes(term);
      return matchStatus && matchDoctor && matchSearch;
    });
  }, [appointments, filter, doctorFilter, search]);

  const attendedCount = visible.filter((a) => a.status === "completed").length;
  const scheduledCount = visible.filter((a) => a.status === "scheduled").length;
  const cancelledCount = visible.filter((a) => a.status === "cancelled").length;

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

  const toggleAttended = async (appt: any, attended: boolean) => {
    setPendingId(appt.id);
    try {
      await updateAppointmentStatus({
        data: { id: appt.id, status: attended ? "completed" : "scheduled" },
      });
      await refetchAppointments();
      toast.success(attended ? `${appt.patients?.full_name} marked attended` : "Marked as not attended");
    } catch (err: any) {
      toast.error(err.message || "Could not update appointment");
    } finally {
      setPendingId(null);
    }
  };

  const exportExcel = async () => {
    const { default: ExcelJS } = await import("exceljs");
    const rows = visible.map((a: any) => ({
      Patient: a.patients?.full_name ?? "",
      Doctor: a.doctors?.full_name ?? "",
      Specialty: a.doctors?.specialty ?? "",
      "Date & time": new Date(a.scheduled_at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", hour12: true }),
      Status: a.status,
      Attended: a.status === "completed" ? "Yes" : "No",
      Notes: a.notes ?? "",
    }));
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("Appointments");
    const columnWidths = [24, 24, 18, 22, 12, 10, 40];
    sheet.columns = Object.keys(rows[0] ?? {
      Patient: "", Doctor: "", Specialty: "", "Date & time": "", Status: "", Attended: "", Notes: "",
    }).map((header, index) => ({ header, key: header, width: columnWidths[index] ?? 20 }));
    rows.forEach((row) => sheet.addRow(row));
    const data = await workbook.xlsx.writeBuffer();
    const blob = new Blob([data], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    const doctorSlug = doctorFilter === "all" ? "clinic" : doctorFilter.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    link.download = `${doctorSlug}-appointments-${new Date().toISOString().slice(0, 10)}.xlsx`;
    link.click();
    URL.revokeObjectURL(url);
    toast.success(doctorFilter === "all" ? "Excel file downloaded" : `Excel file downloaded for ${doctorFilter}`);
  };

  return (
    <div className="container mx-auto px-4 lg:px-8 py-8">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground">Appointments</h1>
          <p className="text-muted-foreground">
            {visible.length} shown · {scheduledCount} scheduled · {attendedCount} attended · {cancelledCount} cancelled
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {canManageClinic && <Button variant="outline" onClick={exportExcel}>
            <Download className="mr-2 h-4 w-4" /> {doctorFilter === "all" ? "Export to Excel" : `Export ${doctorFilter}`}
          </Button>}
          {canManageClinic && <Dialog open={open} onOpenChange={setOpen}>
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
          </Dialog>}
        </div>
      </div>

      <Card>
        <CardHeader className="gap-4">
          <CardTitle className="text-lg flex items-center gap-2">
            <Calendar className="h-5 w-5 text-primary" />
            Appointment list
          </CardTitle>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Input
              placeholder="Search patient or doctor"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="sm:max-w-xs"
            />
            <Select value={filter} onValueChange={(v) => setFilter(v as typeof filter)}>
              <SelectTrigger className="sm:w-48">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                <SelectItem value="scheduled">Scheduled</SelectItem>
                <SelectItem value="completed">Attended</SelectItem>
                <SelectItem value="cancelled">Cancelled</SelectItem>
              </SelectContent>
            </Select>
            {canManageClinic && (
              <Select value={doctorFilter} onValueChange={setDoctorFilter}>
                <SelectTrigger className="sm:w-56">
                  <SelectValue placeholder="All doctors" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All doctors</SelectItem>
                  {doctors.map((d: any) => (
                    <SelectItem key={d.id} value={d.full_name}>{d.full_name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {visible.length === 0 ? (
            <p className="text-sm text-muted-foreground">No appointments match your filters.</p>
          ) : (
            <div className="divide-y divide-border">
              {visible.map((appt: any) => {
                const attended = appt.status === "completed";
                return (
                  <div
                    key={appt.id}
                    className="py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                  >
                    <div className="flex items-start gap-3">
                      <Checkbox
                        checked={attended}
                        disabled={pendingId === appt.id}
                        onCheckedChange={(v) => toggleAttended(appt, v === true)}
                        aria-label={`Mark ${appt.patients?.full_name} attended`}
                        className="mt-1"
                      />
                      <div>
                        <p
                          className={`font-medium ${attended ? "line-through text-muted-foreground" : "text-foreground"}`}
                        >
                          {appt.patients?.full_name}
                        </p>
                        <p className={`text-sm text-muted-foreground ${attended ? "line-through" : ""}`}>
                          {appt.doctors?.full_name} · {appt.doctors?.specialty}
                        </p>
                        {appt.notes ? (
                          <p className="text-xs text-muted-foreground">{appt.notes}</p>
                        ) : null}
                      </div>
                    </div>
                    <div className="flex items-center gap-3 text-sm pl-8 sm:pl-0">
                      <span className={`text-muted-foreground ${attended ? "line-through" : ""}`}>
                        {new Date(appt.scheduled_at).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" })}
                        {" · "}{new Date(appt.scheduled_at).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kolkata" })}
                      </span>
                      <StatusBadge status={appt.status} />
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

function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    scheduled: "bg-primary/10 text-primary",
    completed: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400",
    cancelled: "bg-destructive/10 text-destructive",
  };
  const label = status === "completed" ? "attended" : status;
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${styles[status] ?? "bg-muted text-muted-foreground"}`}>
      {label}
    </span>
  );
}
