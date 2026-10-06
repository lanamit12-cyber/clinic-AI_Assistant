import { createFileRoute, Link, Outlet, useRouterState } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { getPatients, createPatient, getMyAccess } from "@/lib/clinic.functions";
import { Plus, Search } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/patients")({
  head: () => ({
    meta: [
      { title: "Patient Directory — GlowCare Skin Clinic" },
      { name: "description", content: "Manage clinic patients and their records." },
      { property: "og:title", content: "Patient Directory — GlowCare Skin Clinic" },
      { property: "og:description", content: "Manage clinic patients and their records." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: async ({ context }) => {
    await context.queryClient.ensureQueryData({
      queryKey: ["patients"],
      queryFn: () => getPatients(),
    });
  },
  component: PatientsLayout,
});

function PatientsLayout() {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  return pathname.replace(/\/$/, "") === "/patients" ? <PatientsPage /> : <Outlet />;
}

function PatientsPage() {
  const { data, refetch } = useSuspenseQuery({
    queryKey: ["patients"],
    queryFn: () => getPatients(),
  });
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const { data: access } = useSuspenseQuery({ queryKey: ["my-access"], queryFn: () => getMyAccess() });
  const canCreate = access.roles.some((role) => ["admin", "staff", "receptionist"].includes(role));

  const filtered = data.filter((p: any) =>
    p.full_name.toLowerCase().includes(search.toLowerCase()) ||
    (p.email && p.email.toLowerCase().includes(search.toLowerCase()))
  );

  const handleCreate = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const payload = {
      full_name: String(formData.get("full_name")),
      phone: String(formData.get("phone")),
      email: String(formData.get("email")),
      date_of_birth: String(formData.get("date_of_birth")),
      address: String(formData.get("address")),
      medical_history: String(formData.get("medical_history")),
    };
    try {
      await createPatient({ data: payload });
      toast.success("Patient created");
      setOpen(false);
      refetch();
    } catch (err: any) {
      toast.error(err.message || "Failed to create patient");
    }
  };

  return (
    <div className="container mx-auto px-4 lg:px-8 py-8">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground">Patients</h1>
          <p className="text-muted-foreground">View and manage patient records.</p>
        </div>
        {canCreate && <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="mr-2 h-4 w-4" /> Add patient
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>Add new patient</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleCreate} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="full_name">Full name</Label>
                  <Input id="full_name" name="full_name" required />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="phone">Phone</Label>
                  <Input id="phone" name="phone" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="email">Email</Label>
                  <Input id="email" name="email" type="email" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="date_of_birth">Date of birth</Label>
                  <Input id="date_of_birth" name="date_of_birth" type="date" />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="address">Address</Label>
                <Input id="address" name="address" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="medical_history">Medical history</Label>
                <Input id="medical_history" name="medical_history" />
              </div>
              <Button type="submit" className="w-full">Create patient</Button>
            </form>
          </DialogContent>
        </Dialog>}
      </div>

      <Card>
        <CardHeader className="pb-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search patients..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
        </CardHeader>
        <CardContent>
          {filtered.length === 0 ? (
            <p className="text-sm text-muted-foreground">No patients found.</p>
          ) : (
            <div className="divide-y divide-border">
              {filtered.map((patient: any) => (
                <Link
                  key={patient.id}
                  to="/patients/$id"
                  params={{ id: patient.id }}
                  className="flex items-center justify-between py-4 group"
                >
                  <div>
                    <p className="font-medium text-foreground group-hover:text-primary transition-colors">{patient.full_name}</p>
                    <p className="text-sm text-muted-foreground">
                      {patient.phone} {patient.email && `· ${patient.email}`}
                    </p>
                  </div>
                  <span className="text-xs text-muted-foreground">
                    {patient.date_of_birth ? new Date(patient.date_of_birth).toLocaleDateString() : "—"}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
