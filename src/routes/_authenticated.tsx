import { createFileRoute, Outlet, useRouter, useRouterState } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { getMyAccess } from "@/lib/clinic.functions";
import { canOpenStaffPath, landingPath } from "@/lib/access";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  component: AuthenticatedLayout,
});

function AuthenticatedLayout() {
  const router = useRouter();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let mounted = true;
    supabase.auth.getUser().then(async ({ data }) => {
      if (!mounted) return;
      if (!data.user) {
        router.navigate({ to: "/auth" });
        return;
      }
      try {
        const access = await getMyAccess();
        if (!canOpenStaffPath(pathname, access.roles)) {
          router.navigate({ to: landingPath(access.roles), replace: true });
          return;
        }
      } catch {
        router.navigate({ to: "/auth", replace: true });
        return;
      }
      setReady(true);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session) {
        router.navigate({ to: "/auth" });
      }
    });
    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, [pathname, router]);

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return <Outlet />;
}
