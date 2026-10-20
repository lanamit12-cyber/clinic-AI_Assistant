import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import {
  Plus,
  Stethoscope,
  Clock,
  UserRoundCheck,
  Check,
  X,
  Save,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { getAdminDashboard, saveClinicHours, adminReviewReceptionist } from "@/lib/admin.functions";
import { createDoctor } from "@/lib/clinic.functions";
import { clinicHoursSchema, hoursSummary, type ClinicSession } from "@/lib/clinic-hours";
import { SESSIONS } from "@/lib/slots";

export const Route = createFileRoute("/_authenticated/admin")({
  head: () => ({
    meta: [
      { title: "Clinic Administration — GlowCare Skin Clinic" },
      {
        name: "description",
        content:
          "Secure GlowCare administration for doctors, opening hours, and receptionist approvals.",
      },
      { property: "og:title", content: "Clinic Administration — GlowCare Skin Clinic" },
      { property: "og:description", content: "Manage the GlowCare team and clinic schedule." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AdminPage,
});

function AdminPage() {
  const fetchDashboard = useServerFn(getAdminDashboard);
  const addDoctor = useServerFn(createDoctor);
  const reviewRequest = useServerFn(adminReviewReceptionist);
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ["admin-dashboard"],
    queryFn: () => fetchDashboard(),
    refetchInterval: 15000,
  });
  const [open, setOpen] = useState(false);
  const [doctorError, setDoctorError] = useState("");
  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ["admin-dashboard"] });
  };
  const doctor = useMutation({
    mutationFn: (data: { full_name: string; specialty: string; email: string; phone: string }) =>
      addDoctor({ data }),
    onSuccess: async () => {
      setOpen(false);
      toast.success("Doctor added");
      await refresh();
      await queryClient.invalidateQueries({ queryKey: ["clinic-doctors"] });
      await queryClient.invalidateQueries({ queryKey: ["doctors"] });
    },
    onError: (error) => setDoctorError(error.message),
  });
  const review = useMutation({
    mutationFn: (data: { userId: string; approve: boolean }) => reviewRequest({ data }),
    onSuccess: async (_, input) => {
      toast.success(input.approve ? "Receptionist approved" : "Request declined");
      await refresh();
      await queryClient.invalidateQueries({ queryKey: ["receptionist-requests"] });
    },
    onError: (error) => toast.error(error.message),
  });
  if (query.isPending)
    return (
      <div className="container mx-auto px-5 py-12" role="status">
        Loading clinic administration…
      </div>
    );
  if (query.isError)
    return (
      <div className="container mx-auto max-w-3xl px-5 py-12">
        <h1 className="text-2xl font-semibold">Clinic administration</h1>
        <p role="alert" className="my-5 text-destructive">
          {query.error.message}
        </p>
        <Button onClick={() => query.refetch()}>Try again</Button>
        <Button asChild variant="outline" className="ml-3">
          <Link to="/auth/admin">Admin sign in</Link>
        </Button>
      </div>
    );
  const data = query.data;
  return (
    <div className="container mx-auto max-w-6xl px-5 py-10">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="mb-2 flex items-center gap-2 text-sm font-medium text-primary">
            <ShieldCheck className="h-4 w-4" />
            GlowCare Skin Clinic
          </div>
          <h1 className="text-3xl font-semibold">Clinic administration</h1>
        </div>
        <Button asChild variant="outline">
          <Link to="/dashboard">Daily appointments</Link>
        </Button>
      </div>
      <div className="mb-8 grid gap-5 border-y border-border py-6 sm:grid-cols-3">
        <div>
          <Stethoscope className="mb-2 h-5 w-5 text-primary" />
          <p className="text-2xl font-semibold">{data.doctors.length}</p>
          <p className="text-sm text-muted-foreground">Doctors</p>
        </div>
        <div>
          <Clock className="mb-2 h-5 w-5 text-primary" />
          <p className="font-medium">{hoursSummary(data.sessions)}</p>
          <p className="text-sm text-muted-foreground">Clinic hours · 30-minute appointments</p>
        </div>
        <div>
          <UserRoundCheck className="mb-2 h-5 w-5 text-primary" />
          <p className="text-2xl font-semibold">{data.requests.length}</p>
          <p className="text-sm text-muted-foreground">Pending receptionist requests</p>
        </div>
      </div>
      <Tabs defaultValue="doctors">
        <TabsList className="mb-6 h-auto flex-wrap">
          <TabsTrigger value="doctors">Doctors</TabsTrigger>
          <TabsTrigger value="hours">Clinic hours</TabsTrigger>
          <TabsTrigger value="requests">Receptionist requests</TabsTrigger>
        </TabsList>
        <TabsContent value="doctors">
          <div className="mb-5 flex items-center justify-between">
            <h2 className="text-xl font-semibold">Clinic doctors</h2>
            <Button
              onClick={() => {
                setDoctorError("");
                setOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              Add doctor
            </Button>
          </div>
          <div className="divide-y divide-border border-y border-border">
            {data.doctors.length === 0 && (
              <p className="py-8 text-muted-foreground">No doctors added yet.</p>
            )}
            {data.doctors.map((d) => (
              <div key={d.id} className="flex flex-wrap items-center justify-between gap-3 py-5">
                <div className="min-w-0">
                  <p className="break-words font-semibold">{d.full_name}</p>
                  <p className="text-sm text-primary">{d.specialty}</p>
                </div>
                <div className="min-w-0 text-sm text-muted-foreground">
                  {d.email && <p className="break-all">{d.email}</p>}
                  {d.phone && <p>{d.phone}</p>}
                </div>
              </div>
            ))}
          </div>
        </TabsContent>
        <TabsContent value="hours">
          <HoursEditor sessions={data.sessions} />
        </TabsContent>
        <TabsContent value="requests">
          <h2 className="mb-5 text-xl font-semibold">Receptionist access requests</h2>
          <div className="divide-y divide-border border-y border-border">
            {data.requests.length === 0 && (
              <p className="py-8 text-muted-foreground">No pending requests.</p>
            )}
            {data.requests.map((r) => (
              <div
                key={r.user_id}
                className="flex flex-wrap items-center justify-between gap-4 py-5"
              >
                <div className="min-w-0">
                  <p className="break-all font-medium">{r.email}</p>
                  <p className="text-sm text-muted-foreground">
                    Requested{" "}
                    {new Date(r.created_at).toLocaleDateString("en-IN", {
                      timeZone: "Asia/Kolkata",
                    })}
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button
                    disabled={review.isPending}
                    onClick={() => review.mutate({ userId: r.user_id, approve: true })}
                  >
                    <Check className="h-4 w-4" />
                    Approve
                  </Button>
                  <Button
                    variant="outline"
                    disabled={review.isPending}
                    onClick={() => review.mutate({ userId: r.user_id, approve: false })}
                  >
                    <X className="h-4 w-4" />
                    Decline
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </TabsContent>
      </Tabs>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add doctor</DialogTitle>
          </DialogHeader>
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              setDoctorError("");
              const form = new FormData(e.currentTarget);
              doctor.mutate({
                full_name: String(form.get("name")).trim(),
                specialty: String(form.get("specialty")).trim(),
                email: String(form.get("email")).trim(),
                phone: String(form.get("phone")).trim(),
              });
            }}
          >
            <div className="space-y-2">
              <Label htmlFor="doctor-name">Full name</Label>
              <Input id="doctor-name" name="name" required maxLength={100} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="doctor-specialty">Specialty</Label>
              <Input id="doctor-specialty" name="specialty" required maxLength={100} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="doctor-email">Email (optional)</Label>
              <Input id="doctor-email" name="email" type="email" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="doctor-phone">Phone (optional)</Label>
              <Input id="doctor-phone" name="phone" type="tel" />
            </div>
            {doctorError && (
              <p role="alert" className="text-sm text-destructive">
                {doctorError}
              </p>
            )}
            <Button type="submit" disabled={doctor.isPending}>
              <Plus className="h-4 w-4" />
              {doctor.isPending ? "Adding…" : "Add doctor"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function HoursEditor({ sessions }: { sessions: ClinicSession[] }) {
  const [draft, setDraft] = useState<ClinicSession[]>(sessions);
  const [error, setError] = useState("");
  const saveHours = useServerFn(saveClinicHours);
  const queryClient = useQueryClient();
  const save = useMutation({
    mutationFn: () => saveHours({ data: clinicHoursSchema.parse(draft) }),
    onSuccess: async () => {
      setError("");
      toast.success("Clinic hours saved");
      await Promise.all(
        ["admin-dashboard", "clinic-hours", "slots"].map((key) =>
          queryClient.invalidateQueries({ queryKey: [key] }),
        ),
      );
    },
    onError: (error) => setError(error.message),
  });
  return (
    <form
      className="max-w-2xl"
      onSubmit={(e) => {
        e.preventDefault();
        const result = clinicHoursSchema.safeParse(draft);
        if (!result.success) {
          setError(result.error.issues[0]?.message ?? "Check clinic hours.");
          return;
        }
        setError("");
        save.mutate();
      }}
    >
      <h2 className="mb-5 text-xl font-semibold">Clinic hours</h2>
      {SESSIONS.map((defaults) => {
        const current = draft.find((s) => s.label === defaults.label);
        return (
          <div key={defaults.label} className="border-t border-border py-5">
            <div className="mb-4 flex items-center justify-between">
              <Label htmlFor={`enabled-${defaults.label}`} className="text-base">
                {defaults.label}
              </Label>
              <Switch
                id={`enabled-${defaults.label}`}
                checked={Boolean(current)}
                onCheckedChange={(enabled) =>
                  setDraft((old) =>
                    enabled
                      ? [...old, { ...defaults }].sort((a, b) =>
                          a.label === b.label ? 0 : a.label === "Morning" ? -1 : 1,
                        )
                      : old.filter((s) => s.label !== defaults.label),
                  )
                }
              />
            </div>
            {current && (
              <div className="grid grid-cols-2 gap-4">
                {(["start", "end"] as const).map((field) => (
                  <div key={field} className="space-y-2">
                    <Label htmlFor={`${defaults.label}-${field}`}>
                      {field === "start" ? "Opens at" : "Closes at"}
                    </Label>
                    <Input
                      type="time"
                      step={1800}
                      id={`${defaults.label}-${field}`}
                      value={current[field]}
                      required
                      onChange={(e) =>
                        setDraft((old) =>
                          old.map((s) =>
                            s.label === defaults.label ? { ...s, [field]: e.target.value } : s,
                          ),
                        )
                      }
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })}
      <p className="my-4 text-sm text-muted-foreground">India Standard Time · 30-minute slots</p>
      {!draft.length && (
        <p className="mb-4 text-sm text-muted-foreground">Clinic closed for new bookings.</p>
      )}
      {error && (
        <p role="alert" className="mb-4 text-sm text-destructive">
          {error}
        </p>
      )}
      <Button type="submit" disabled={save.isPending}>
        <Save className="h-4 w-4" />
        {save.isPending ? "Saving…" : "Save clinic hours"}
      </Button>
    </form>
  );
}
