import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { CalendarDays, History, Search, ShieldCheck, Users, ArrowRight, Download } from "lucide-react";
import { getDoctorPortal } from "@/lib/doctor.functions";
import { updateAppointmentStatus } from "@/lib/clinic.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/doctor-portal")({
  head: () => ({ meta: [
    { title: "Doctor Portal — GlowCare Skin Clinic" },
    { name: "description", content: "Private doctor access to assigned patients, upcoming appointments, and visit history at GlowCare." },
    { property: "og:title", content: "Doctor Portal — GlowCare Skin Clinic" },
    { property: "og:description", content: "Private doctor access to assigned patients and visit history." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: DoctorPortal,
});

const dateTime = (value: string) => new Date(value).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" });

function DoctorPortal() {
  const query = useQuery({ queryKey: ["doctor-portal"], queryFn: () => getDoctorPortal(), refetchInterval: 15_000 });
  const [tab, setTab] = useState<"upcoming" | "history" | "patients">("upcoming");
  const [search, setSearch] = useState("");
  const [pendingId, setPendingId] = useState<string | null>(null);

  const toggleAttended = async (visit: { id: string; patients?: { full_name?: string } | null }, attended: boolean) => {
    setPendingId(visit.id);
    try {
      await updateAppointmentStatus({ data: { id: visit.id, status: attended ? "completed" : "scheduled" } });
      await query.refetch();
      toast.success(attended ? `${visit.patients?.full_name ?? "Patient"} marked attended` : "Marked as not attended");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update attendance");
    } finally {
      setPendingId(null);
    }
  };

  const exportSchedule = async (doctorName: string, rows: Array<{ scheduled_at: string; status: string; notes: string | null; patients?: { full_name?: string; phone?: string | null } | null }>) => {
    const { default: ExcelJS } = await import("exceljs");
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("My appointments");
    const data = rows.map((visit) => ({
      Patient: visit.patients?.full_name ?? "",
      Phone: visit.patients?.phone ?? "",
      "Date & time": new Date(visit.scheduled_at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }),
      Status: visit.status,
      Attended: visit.status === "completed" ? "Yes" : "No",
      Notes: visit.notes ?? "",
    }));
    const widths = [24, 16, 22, 12, 10, 40];
    sheet.columns = Object.keys(data[0] ?? { Patient: "", Phone: "", "Date & time": "", Status: "", Attended: "", Notes: "" })
      .map((header, index) => ({ header, key: header, width: widths[index] ?? 20 }));
    data.forEach((row) => sheet.addRow(row));
    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${doctorName.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-schedule-${new Date().toISOString().slice(0, 10)}.xlsx`;
    link.click();
    URL.revokeObjectURL(url);
    toast.success("Excel file downloaded");
  };
  if (query.isPending) return <div className="container mx-auto px-4 py-12 text-muted-foreground">Loading your doctor portal…</div>;
  if (query.isError || !query.data) return <div className="container mx-auto px-4 py-12"><h1 className="text-xl font-semibold">Doctor portal unavailable</h1><p className="mt-2 text-muted-foreground">{query.error?.message ?? "Please sign in with your linked doctor account."}</p><Button asChild className="mt-4"><Link to="/auth/doctor">Doctor sign in</Link></Button></div>;
  const { doctor, appointments } = query.data;
  const now = Date.now();
  const upcoming = appointments.filter((visit) => visit.status === "scheduled" && new Date(visit.scheduled_at).getTime() > now).sort((a, b) => a.scheduled_at.localeCompare(b.scheduled_at));
  const history = appointments.filter((visit) => !upcoming.some((item) => item.id === visit.id));
  const patients = Array.from(new Map(appointments.flatMap((visit) => visit.patients ? [[visit.patient_id, visit.patients] as const] : [])).values());
  const visits = (tab === "upcoming" ? upcoming : history).filter((visit) => `${visit.patients?.full_name ?? ""} ${visit.notes ?? ""}`.toLowerCase().includes(search.toLowerCase()));
  const filteredPatients = patients.filter((patient) => `${patient.full_name} ${patient.email ?? ""}`.toLowerCase().includes(search.toLowerCase()));
  return <div className="container mx-auto max-w-6xl px-4 py-8 lg:px-8">
    <header className="border-b border-border pb-7">
      <div className="mb-3 flex items-center gap-2 text-sm text-primary"><ShieldCheck className="h-4 w-4" /> Doctor portal</div>
      <h1 className="text-3xl font-semibold">{doctor.full_name}</h1>
      <p className="mt-1 text-muted-foreground">{doctor.specialty} · GlowCare Skin Clinic</p>
    </header>
    <div className="grid grid-cols-3 divide-x divide-border border-b border-border py-6">
      {[{ label: "My patients", count: patients.length, icon: Users }, { label: "Upcoming", count: upcoming.length, icon: CalendarDays }, { label: "Visit history", count: history.length, icon: History }].map((stat) => <div key={stat.label} className="px-3 first:pl-0"><stat.icon className="mb-2 h-5 w-5 text-primary" /><p className="text-2xl font-semibold">{stat.count}</p><p className="text-sm text-muted-foreground">{stat.label}</p></div>)}
    </div>
    <div className="my-6 flex flex-col justify-between gap-4 sm:flex-row">
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Doctor portal views">
        {(["upcoming", "history", "patients"] as const).map((view) => <Button key={view} role="tab" aria-selected={tab === view} variant={tab === view ? "default" : "outline"} onClick={() => setTab(view)}>{view === "upcoming" ? "Upcoming appointments" : view === "history" ? "Visit history" : "My patients"}</Button>)}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative sm:w-64"><Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" /><Input aria-label="Search my patients" placeholder="Search patients" className="pl-9" value={search} onChange={(event) => setSearch(event.target.value)} /></div>
        <Button variant="outline" onClick={() => exportSchedule(doctor.full_name, appointments)}><Download className="mr-2 h-4 w-4" /> Download my schedule</Button>
      </div>
    </div>
    <section aria-label={tab === "patients" ? "Assigned patients" : "Doctor appointments"} className="divide-y divide-border border-y border-border">
      {tab === "patients" ? filteredPatients.map((patient) => <div key={patient.id} className="flex flex-wrap items-center justify-between gap-3 py-5"><div className="min-w-0"><p className="font-semibold">{patient.full_name}</p><p className="break-words text-sm text-muted-foreground">{patient.phone || patient.email || "No contact details recorded"}</p><p className="mt-1 text-xs text-muted-foreground">{appointments.filter((visit) => visit.patient_id === patient.id).length} appointments</p></div><Button asChild variant="outline" size="sm"><Link to="/patients/$id" params={{ id: patient.id }}>Patient record <ArrowRight className="ml-2 h-4 w-4" /></Link></Button></div>) : visits.map((visit) => <article key={visit.id} className="flex flex-wrap items-start justify-between gap-3 py-5"><div className="flex min-w-0 items-start gap-3">{visit.status !== "cancelled" && <Checkbox checked={visit.status === "completed"} disabled={pendingId === visit.id} onCheckedChange={(value) => toggleAttended(visit, value === true)} aria-label={`Mark ${visit.patients?.full_name ?? "patient"} attended`} className="mt-1" />}<div className="min-w-0"><Link to="/patients/$id" params={{ id: visit.patient_id }} className={`font-semibold text-primary hover:underline ${visit.status === "completed" ? "line-through" : ""}`}>{visit.patients?.full_name ?? "Patient"}</Link><p className="mt-1 text-sm text-muted-foreground">{dateTime(visit.scheduled_at)}</p>{visit.notes && <p className="mt-2 break-words text-sm">{visit.notes}</p>}</div></div><span className={`text-sm capitalize ${visit.status === "cancelled" ? "text-destructive" : "text-muted-foreground"}`}>{visit.status === "completed" ? "Attended" : visit.status}</span></article>)}
      {(tab === "patients" ? filteredPatients.length : visits.length) === 0 && <p className="py-10 text-center text-muted-foreground">{search ? "No matching patients." : tab === "upcoming" ? "No upcoming appointments." : tab === "patients" ? "No assigned patients yet." : "No visit history yet."}</p>}
    </section>
  </div>;
}