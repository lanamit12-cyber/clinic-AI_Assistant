import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { CalendarCheck, MessageCircle, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PatientPortalAccess } from "@/components/PatientPortalAccess";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/patient-app")({
  head: () => ({
    meta: [
      { title: "GlowCare Patient App — Book and Manage Visits" },
      { name: "description", content: "Open the private GlowCare patient portal, talk to Siya, and manage skin clinic appointments." },
      { property: "og:title", content: "GlowCare Patient App" },
      { property: "og:description", content: "Book with Siya and manage your GlowCare appointments privately." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: PatientAppPage,
});

function PatientAppPage() {
  const navigate = useNavigate();
  const [signedIn, setSignedIn] = useState<boolean | null>(null);

  useEffect(() => {
    let active = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      if (data.session) void navigate({ to: "/my-appointments", replace: true });
      else setSignedIn(false);
    });
    return () => { active = false; };
  }, [navigate]);

  if (signedIn === null) return <div className="flex min-h-[60vh] items-center justify-center text-muted-foreground">Opening your portal…</div>;

  return (
    <div className="container mx-auto px-4 py-10 lg:px-8">
      <div className="mx-auto max-w-4xl">
        <div className="mb-8 text-center">
          <p className="mb-2 text-sm font-semibold text-primary">GlowCare Patient Companion</p>
          <h1 className="text-3xl font-bold text-foreground sm:text-4xl">Your skin clinic, in your pocket</h1>
          <p className="mx-auto mt-3 max-w-2xl text-muted-foreground">
            Sign in to book with Siya by voice, view upcoming visits, and manage your appointments privately.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Button asChild><Link to="/auth">Patient sign in</Link></Button>
            <Button asChild variant="outline"><Link to="/book">Voice Chat Bot</Link></Button>
          </div>
        </div>

        <div className="mb-6 grid gap-4 sm:grid-cols-3">
          <div className="border-t border-border pt-4"><CalendarCheck className="mb-2 h-5 w-5 text-primary" /><p className="font-medium">Live availability</p><p className="mt-1 text-sm text-muted-foreground">Choose real 30-minute slots from GlowCare records.</p></div>
          <div className="border-t border-border pt-4"><MessageCircle className="mb-2 h-5 w-5 text-primary" /><p className="font-medium">Talk to Siya</p><p className="mt-1 text-sm text-muted-foreground">Book in English, Hindi, or Marathi.</p></div>
          <div className="border-t border-border pt-4"><ShieldCheck className="mb-2 h-5 w-5 text-primary" /><p className="font-medium">Private access</p><p className="mt-1 text-sm text-muted-foreground">Only you can see your portal and appointment history.</p></div>
        </div>

        <div className="mx-auto max-w-xl"><PatientPortalAccess /></div>
      </div>
    </div>
  );
}