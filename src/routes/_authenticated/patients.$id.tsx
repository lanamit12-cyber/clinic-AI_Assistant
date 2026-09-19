import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { getPatient } from "@/lib/clinic.functions";
import { Calendar, Mail, Phone, MapPin, FileText } from "lucide-react";

export const Route = createFileRoute("/_authenticated/patients/$id")({
  head: ({ params }) => ({
    meta: [
      { title: "Patient details — Clinic Assistant" },
      { name: "description", content: "View patient details, appointments, prescriptions, and invoices." },
      { property: "og:title", content: "Patient details — Clinic Assistant" },
      { property: "og:description", content: "View patient details, appointments, prescriptions, and invoices." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: async ({ context, params }) => {
    await context.queryClient.ensureQueryData({
      queryKey: ["patient", params.id],
      queryFn: () => getPatient({ data: { id: params.id } }),
    });
  },
  component: PatientDetailPage,
});

function PatientDetailPage() {
  const { id } = Route.useParams();
  const { data } = useSuspenseQuery({
    queryKey: ["patient", id],
    queryFn: () => getPatient({ data: { id } }),
  });

  if (!data.patient) {
    return <div className="container mx-auto px-4 py-8 text-muted-foreground">Patient not found.</div>;
  }

  const patient = data.patient;

  return (
    <div className="container mx-auto px-4 lg:px-8 py-8">
      <div className="mb-6">
        <h1 className="text-3xl font-bold tracking-tight text-foreground">{patient.full_name}</h1>
        <p className="text-muted-foreground">Patient record</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <CardHeader>
            <CardTitle className="text-lg">Contact info</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center gap-3 text-sm">
              <Phone className="h-4 w-4 text-primary" />
              <span>{patient.phone || "—"}</span>
            </div>
            <div className="flex items-center gap-3 text-sm">
              <Mail className="h-4 w-4 text-primary" />
              <span>{patient.email || "—"}</span>
            </div>
            <div className="flex items-center gap-3 text-sm">
              <MapPin className="h-4 w-4 text-primary" />
              <span>{patient.address || "—"}</span>
            </div>
            <div className="flex items-center gap-3 text-sm">
              <Calendar className="h-4 w-4 text-primary" />
              <span>{patient.date_of_birth ? new Date(patient.date_of_birth).toLocaleDateString() : "—"}</span>
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <FileText className="h-5 w-5 text-primary" />
              Medical history
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-foreground whitespace-pre-line">{patient.medical_history || "No medical history recorded."}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Appointments</CardTitle>
          </CardHeader>
          <CardContent>
            {data.appointments.length === 0 ? (
              <p className="text-sm text-muted-foreground">No appointments.</p>
            ) : (
              <div className="divide-y divide-border">
                {data.appointments.map((appt: any) => (
                  <div key={appt.id} className="py-3">
                    <p className="text-sm font-medium">{new Date(appt.scheduled_at).toLocaleString()}</p>
                    <p className="text-xs text-muted-foreground">
                      {appt.doctors?.full_name} · {appt.status}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Prescriptions</CardTitle>
          </CardHeader>
          <CardContent>
            {data.prescriptions.length === 0 ? (
              <p className="text-sm text-muted-foreground">No prescriptions.</p>
            ) : (
              <div className="divide-y divide-border">
                {data.prescriptions.map((rx: any) => (
                  <div key={rx.id} className="py-3">
                    <p className="text-sm font-medium">{rx.medication}</p>
                    <p className="text-xs text-muted-foreground">{rx.dosage}</p>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Invoices</CardTitle>
          </CardHeader>
          <CardContent>
            {data.invoices.length === 0 ? (
              <p className="text-sm text-muted-foreground">No invoices.</p>
            ) : (
              <div className="divide-y divide-border">
                {data.invoices.map((inv: any) => (
                  <div key={inv.id} className="py-3 flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium">₹{Number(inv.amount).toLocaleString()}</p>
                      <p className="text-xs text-muted-foreground">{inv.description}</p>
                    </div>
                    <Badge variant={inv.status === "paid" ? "default" : inv.status === "overdue" ? "destructive" : "secondary"}>
                      {inv.status}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
