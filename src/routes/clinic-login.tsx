import { createFileRoute, Link } from "@tanstack/react-router";
import { MessageCircle, Stethoscope, UserRoundCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PatientPortalAccess } from "@/components/PatientPortalAccess";

export const Route = createFileRoute("/clinic-login")({
  head: () => ({ meta: [
    { title: "Clinic Staff Sign In — GlowCare" },
    { name: "description", content: "Separate secure sign-in for GlowCare reception and doctors." },
    { property: "og:title", content: "Clinic Staff Sign In — GlowCare" },
    { property: "og:description", content: "Access the reception dashboard or your private doctor portal." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: ClinicLogin,
});

function ClinicLogin() {
  return <div className="container mx-auto max-w-3xl px-4 py-12">
    <h1 className="text-3xl font-semibold">GlowCare Skin Clinic login</h1>
    <Button asChild variant="outline" className="mt-5"><Link to="/auth/admin">Clinic admin sign in</Link></Button>
    <div className="my-8 grid gap-4 sm:grid-cols-2">
      <section className="border-y border-border py-6">
        <UserRoundCheck className="mb-3 h-6 w-6 text-primary" />
        <h2 className="mb-4 text-xl font-semibold">Reception</h2>
        <Button asChild><Link to="/auth/receptionist">Receptionist sign in</Link></Button>
        <Button asChild variant="outline" className="mt-3"><Link to="/inbox"><MessageCircle className="mr-2 h-4 w-4" />WhatsApp inbox</Link></Button>
        <Button asChild variant="outline" className="mt-3"><Link to="/receptionist-signup">Create receptionist account</Link></Button>
      </section>
      <section className="border-y border-border py-6">
        <Stethoscope className="mb-3 h-6 w-6 text-primary" />
        <h2 className="mb-4 text-xl font-semibold">Doctor</h2>
        <Button asChild variant="outline"><Link to="/auth/doctor">Doctor sign in</Link></Button>
      </section>
    </div>
    <PatientPortalAccess />
  </div>;
}