import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BellRing, MessageSquare, RefreshCw, Check } from "lucide-react";
import { getReminders, markReminder, refreshReminders } from "@/lib/reminders.functions";

export const Route = createFileRoute("/_authenticated/reminders")({
  head: () => ({
    meta: [
      { title: "Appointment Reminders — Clinic Assistant" },
      {
        name: "description",
        content: "See every patient due a 2-hour appointment reminder and send it to their contact number.",
      },
      { property: "og:title", content: "Appointment Reminders — Clinic Assistant" },
      {
        property: "og:description",
        content: "Two-hour reminder queue for the clinic's upcoming appointments.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: RemindersPage,
});

function fmt(iso: string | null) {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" });
}

function RemindersPage() {
  const queryClient = useQueryClient();
  const remindersQuery = useQuery({ queryKey: ["reminders"], queryFn: () => getReminders() });

  const refresh = useMutation({
    mutationFn: () => refreshReminders(),
    onSuccess: (r) => {
      toast.success(`${r.queued} new reminder${r.queued === 1 ? "" : "s"} ready to send`);
      queryClient.invalidateQueries({ queryKey: ["reminders"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const mark = useMutation({
    mutationFn: (vars: { id: string; status: "pending" | "sent" | "failed" }) =>
      markReminder({ data: vars }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["reminders"] }),
    onError: (e: Error) => toast.error(e.message),
  });

  const rows = remindersQuery.data ?? [];
  const pending = rows.filter((r) => r.status === "pending");

  return (
    <div className="container mx-auto px-4 py-10 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground">Reminders</h1>
          <p className="mt-2 text-muted-foreground">
            Patients are reminded 2 hours before their appointment on the contact number they booked with.
          </p>
        </div>
        <Button onClick={() => refresh.mutate()} disabled={refresh.isPending} variant="outline">
          <RefreshCw className="mr-2 h-4 w-4" />
          {refresh.isPending ? "Checking…" : "Check now"}
        </Button>
      </div>

      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Waiting to be sent</CardTitle>
          </CardHeader>
          <CardContent className="text-3xl font-semibold">{pending.length}</CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total reminders</CardTitle>
          </CardHeader>
          <CardContent className="text-3xl font-semibold">{rows.length}</CardContent>
        </Card>
      </div>

      <Card className="mt-8">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <BellRing className="h-5 w-5 text-primary" />
            Reminder queue
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {remindersQuery.isLoading ? (
            <p className="text-sm text-muted-foreground">Loading…</p>
          ) : rows.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No reminders yet. They appear automatically two hours before each appointment.
            </p>
          ) : (
            rows.map((r) => (
              <div
                key={r.id}
                className="flex flex-col gap-3 rounded-lg border border-border p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium text-foreground">{r.patient}</span>
                    <Badge variant={r.status === "sent" ? "default" : r.status === "pending" ? "secondary" : "outline"}>
                      {r.status}
                    </Badge>
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {r.doctor} · appointment {fmt(r.scheduled_at)} · remind at {fmt(r.remind_at)}
                  </p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {r.phone ? r.phone : "No contact number on file"}
                  </p>
                </div>
                <div className="flex shrink-0 gap-2">
                  {r.phone && (
                    <Button asChild size="sm" variant="outline">
                      <a
                        href={`https://wa.me/${r.phone.replace(/[^0-9]/g, "")}?text=${encodeURIComponent(r.message)}`}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <MessageSquare className="mr-2 h-4 w-4" />
                        Message
                      </a>
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant={r.status === "sent" ? "secondary" : "default"}
                    onClick={() =>
                      mark.mutate({ id: r.id, status: r.status === "sent" ? "pending" : "sent" })
                    }
                  >
                    <Check className="mr-2 h-4 w-4" />
                    {r.status === "sent" ? "Undo" : "Mark sent"}
                  </Button>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
