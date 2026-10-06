import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { ArrowRight, CalendarDays, Mic, ShieldCheck, Sparkles } from "lucide-react";
import skincareHero from "@/assets/glowcare-skincare-hero.jpg";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "GlowCare Skin Clinic — Skin Consultations & Siya Voice Chat Bot" },
      { name: "description", content: "Meet GlowCare Skin Clinic. Talk to Siya in English, Hindi or Marathi, explore skin treatments, and manage your visits online." },
      { property: "og:title", content: "GlowCare Skin Clinic — Skin Consultations & Siya Voice Chat Bot" },
      { property: "og:description", content: "Talk to Siya in English, Hindi or Marathi and manage your GlowCare skin clinic visits online." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: HomePage,
});

const treatments = ["Acne care", "Pigmentation", "Chemical peels", "Laser hair removal", "Hair fall care", "Skin consultations"];

function HomePage() {
  return (
    <div className="bg-background">
      <section className="relative isolate flex min-h-[570px] items-center overflow-hidden sm:min-h-[640px] lg:min-h-[690px]">
        <img src={skincareHero} alt="Skin specialist consulting with a patient at GlowCare" className="absolute inset-0 -z-20 h-full w-full object-cover object-[62%_center] lg:object-center" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-background via-background/95 to-background/10 max-lg:bg-gradient-to-t max-lg:from-background max-lg:via-background/80 max-lg:to-transparent" />
        <div className="container mx-auto flex w-full items-end px-5 pb-12 pt-56 sm:px-8 lg:items-center lg:py-20">
          <div className="max-w-[560px]">
            <p className="mb-5 flex items-center gap-2 text-sm font-semibold uppercase text-primary"><Sparkles className="h-4 w-4" /> Personalised skin care</p>
            <h1 className="font-serif text-5xl font-medium leading-[1.04] text-foreground sm:text-6xl lg:text-7xl">GlowCare<br />Skin Clinic</h1>
            <p className="mt-6 max-w-md text-base leading-relaxed text-foreground/80 sm:text-lg">Feel at home in your skin. Consult our skin specialists and plan your visit with Siya, your voice chat bot.</p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Button asChild size="lg" className="gap-2"><Link to="/book"><Mic className="h-4 w-4" /> Voice Chat Bot <ArrowRight className="h-4 w-4" /></Link></Button>
              <Button asChild size="lg" variant="outline"><Link to="/patient-app">Patient portal</Link></Button>
               <Button asChild size="lg" variant="outline"><Link to="/clinic-login">Skin Clinic login</Link></Button>
            </div>
            <p className="mt-5 text-sm text-muted-foreground">Siya speaks English, हिंदी &amp; मराठी</p>
          </div>
        </div>
      </section>

      <section className="border-t border-border bg-secondary/50 py-10 sm:py-14">
        <div className="container mx-auto grid gap-8 px-5 sm:px-8 lg:grid-cols-[1fr_2fr] lg:gap-16">
          <div>
            <p className="text-sm font-semibold uppercase text-primary">At GlowCare</p>
            <h2 className="mt-3 font-serif text-3xl text-foreground sm:text-4xl">Care for your skin, your way.</h2>
          </div>
          <div className="grid grid-cols-2 gap-x-5 gap-y-4 sm:grid-cols-3">
            {treatments.map((treatment, i) => <div key={treatment} className="border-t border-border pt-3 text-sm font-medium text-foreground"><span className="mr-3 text-primary">0{i + 1}</span>{treatment}</div>)}
          </div>
        </div>
      </section>

      <section className="border-t border-border py-12 sm:py-16">
        <div className="container mx-auto grid gap-7 px-5 sm:grid-cols-3 sm:px-8">
          <div className="flex items-start gap-4"><Mic className="mt-1 h-5 w-5 shrink-0 text-primary" /><div><h3 className="font-semibold">Talk to Siya</h3><p className="mt-1 text-sm text-muted-foreground">Find a time using your voice or a message.</p></div></div>
          <div className="flex items-start gap-4"><CalendarDays className="mt-1 h-5 w-5 shrink-0 text-primary" /><div><h3 className="font-semibold">Choose your visit</h3><p className="mt-1 text-sm text-muted-foreground">See available 30-minute appointments.</p></div></div>
          <div className="flex items-start gap-4"><ShieldCheck className="mt-1 h-5 w-5 shrink-0 text-primary" /><div><h3 className="font-semibold">Your private portal</h3><p className="mt-1 text-sm text-muted-foreground">Keep track of your upcoming and previous visits.</p></div></div>
        </div>
        <div className="container mx-auto mt-10 border-t border-border px-5 pt-6 sm:px-8"><Link to="/auth/receptionist" className="inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline">Clinic staff sign in <ArrowRight className="h-4 w-4" /></Link><span className="mx-4 text-border">|</span><Link to="/auth/doctor" className="inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline">Doctor sign in <ArrowRight className="h-4 w-4" /></Link></div>
      </section>
    </div>
  );
}