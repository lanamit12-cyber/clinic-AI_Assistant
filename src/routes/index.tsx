import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Calendar, Users, Stethoscope, ClipboardList } from "lucide-react";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "GlowCare Skin Clinic — Book a Skin Consultation" },
      { name: "description", content: "Book a GlowCare skin consultation online in Marathi, Hindi, or English." },
      { property: "og:title", content: "GlowCare Skin Clinic — Book a Skin Consultation" },
      { property: "og:description", content: "Book a GlowCare skin consultation online in Marathi, Hindi, or English." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: HomePage,
});

function HomePage() {
  return (
    <div className="flex flex-col">
      <section className="relative overflow-hidden bg-gradient-to-b from-primary/5 to-background py-20 lg:py-28">
        <div className="container mx-auto px-4 lg:px-8 text-center">
          <div className="inline-flex items-center rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-sm font-medium text-primary mb-6">
            Modern skin care
          </div>
          <h1 className="text-4xl font-bold tracking-tight text-foreground sm:text-5xl lg:text-6xl">
            Book your skin consultation in seconds
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg text-muted-foreground">
            Pick a time yourself, or simply speak to our booking assistant in Marathi, Hindi or English — she books it for you and reminds you before your visit.
          </p>
          <div className="mt-10 flex flex-wrap justify-center gap-4">
            <Button asChild size="lg">
              <Link to="/book">Book an appointment</Link>
            </Button>
            <Button asChild variant="outline" size="lg">
              <Link to="/auth/receptionist">Clinic staff sign in</Link>
            </Button>
          </div>
        </div>
      </section>

      <section className="py-16 lg:py-24">
        <div className="container mx-auto px-4 lg:px-8">
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            <FeatureCard
              icon={<Calendar className="h-6 w-6" />}
              title="Appointments"
              description="Schedule and track visits with a clear daily and weekly view."
            />
            <FeatureCard
              icon={<Users className="h-6 w-6" />}
              title="Patients"
              description="Keep complete patient records, history, and contact details in one place."
            />
            <FeatureCard
              icon={<Stethoscope className="h-6 w-6" />}
              title="Doctors"
              description="Manage doctor profiles, specialties, and availability effortlessly."
            />
            <FeatureCard
              icon={<ClipboardList className="h-6 w-6" />}
              title="Billing"
              description="Create invoices, track payments, and stay on top of overdue accounts."
            />
          </div>
        </div>
      </section>
    </div>
  );
}

function FeatureCard({ icon, title, description }: { icon: React.ReactNode; title: string; description: string }) {
  return (
    <Card className="transition-shadow hover:shadow-md">
      <CardContent className="p-6">
        <div className="mb-4 inline-flex items-center justify-center rounded-lg bg-primary/10 p-3 text-primary">
          {icon}
        </div>
        <h3 className="text-lg font-semibold text-foreground">{title}</h3>
        <p className="mt-2 text-sm text-muted-foreground">{description}</p>
      </CardContent>
    </Card>
  );
}
