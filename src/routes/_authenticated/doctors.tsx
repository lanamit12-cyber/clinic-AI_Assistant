import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { getDoctors, createDoctor, getMyAccess } from "@/lib/clinic.functions";
import { Plus, Stethoscope } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/doctors")({
  head: () => ({
    meta: [
      { title: "Doctors — Clinic Assistant" },
      { name: "description", content: "Manage clinic doctors and their specialties." },
      { property: "og:title", content: "Doctors — Clinic Assistant" },
      { property: "og:description", content: "Manage clinic doctors and their specialties." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: async ({ context }) => {
    await context.queryClient.ensureQueryData({
      queryKey: ["doctors"],
      queryFn: () => getDoctors(),
    });
  },
  component: DoctorsPage,
});

function DoctorsPage() {
  const { data, refetch } = useSuspenseQuery({
    queryKey: ["doctors"],
    queryFn: () => getDoctors(),
  });
  const [open, setOpen] = useState(false);
  const { data: access } = useSuspenseQuery({ queryKey: ["my-access"], queryFn: () => getMyAccess() });
  const isAdmin = access.roles.includes("admin");

  const handleCreate = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const payload = {
      full_name: String(formData.get("full_name")),
      specialty: String(formData.get("specialty")),
      phone: String(formData.get("phone")),
      email: String(formData.get("email")),
      bio: String(formData.get("bio")),
    };
    try {
      await createDoctor({ data: payload });
      toast.success("Doctor added");
      setOpen(false);
      refetch();
    } catch (err: any) {
      toast.error(err.message || "Failed to add doctor");
    }
  };

  return (
    <div className="container mx-auto px-4 lg:px-8 py-8">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground">Doctors</h1>
          <p className="text-muted-foreground">Manage doctors and their specialties.</p>
        </div>
        {isAdmin && <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="mr-2 h-4 w-4" /> Add doctor
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>Add new doctor</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleCreate} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="full_name">Full name</Label>
                  <Input id="full_name" name="full_name" required />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="specialty">Specialty</Label>
                  <Input id="specialty" name="specialty" required />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="phone">Phone</Label>
                  <Input id="phone" name="phone" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="email">Email</Label>
                  <Input id="email" name="email" type="email" />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="bio">Bio</Label>
                <Input id="bio" name="bio" />
              </div>
              <Button type="submit" className="w-full">Add doctor</Button>
            </form>
          </DialogContent>
        </Dialog>}
      </div>

      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {data.map((doctor: any) => (
          <Card key={doctor.id} className="transition-shadow hover:shadow-md">
            <CardHeader className="pb-3">
              <div className="mb-3 inline-flex items-center justify-center rounded-full bg-primary/10 p-2 text-primary w-fit">
                <Stethoscope className="h-5 w-5" />
              </div>
              <CardTitle className="text-lg">{doctor.full_name}</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm font-medium text-primary">{doctor.specialty}</p>
              <p className="mt-2 text-sm text-muted-foreground">{doctor.bio || "No bio provided."}</p>
              <div className="mt-4 space-y-1 text-sm text-muted-foreground">
                {doctor.phone && <p>{doctor.phone}</p>}
                {doctor.email && <p>{doctor.email}</p>}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
