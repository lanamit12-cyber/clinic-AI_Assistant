import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  useRouterState,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { Toaster } from "@/components/ui/sonner";
import { Button } from "@/components/ui/button";
import { WorkspaceSwitcher } from "@/components/WorkspaceSwitcher";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { CalendarDays, Menu, Mic, Sparkles, UserRound } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { getMyAccess } from "@/lib/clinic.functions";
import type { ClinicRole } from "@/lib/access";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Button
            onClick={() => {
              router.invalidate();
              reset();
            }}
          >
            Try again
          </Button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "GlowCare Skin Clinic" },
      { name: "description", content: "GlowCare appointment booking and secure clinic management." },
      { name: "author", content: "GlowCare Skin Clinic" },
      { property: "og:title", content: "GlowCare Skin Clinic" },
      { property: "og:description", content: "GlowCare appointment booking and secure clinic management." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:site", content: "@ClinicAssistant" },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "icon", href: "/favicon.ico", type: "image/x-icon" },
      { rel: "manifest", href: "/manifest.webmanifest" },
      { rel: "apple-touch-icon", href: "/glowcare-192.png" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const patientExperience = ["/patient-app", "/auth", "/book", "/my-appointments"].includes(pathname);

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      void navigator.serviceWorker.getRegistrations().then((registrations) => {
        for (const registration of registrations) {
          if (registration.active?.scriptURL.endsWith("/sw.js")) void registration.unregister();
        }
      });
    }
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <div className="min-h-screen flex flex-col bg-background">
        {patientExperience ? <div className="flex items-center justify-between gap-3 border-b border-border bg-card px-5 py-4">
          <Link to="/patient-app" className="flex min-w-0 items-center gap-2 text-xl font-semibold text-primary"><Sparkles className="h-5 w-5 shrink-0" /><span className="truncate">GlowCare Patient App</span></Link>
          <WorkspaceSwitcher key={pathname} />
        </div> : <Header />}
        <main className="flex-1">
          <Outlet />
        </main>
        {!patientExperience && <Footer />}
        {patientExperience && pathname !== "/auth" && pathname !== "/patient-app" && <nav className="sticky bottom-0 z-50 grid grid-cols-3 border-t border-border bg-card pb-[env(safe-area-inset-bottom)]" aria-label="Patient app navigation">
          <Link to="/my-appointments" className="flex min-h-16 flex-col items-center justify-center gap-1 text-xs text-primary"><CalendarDays className="h-5 w-5" /> Visits</Link>
          <Link to="/book" className="flex min-h-16 flex-col items-center justify-center gap-1 text-xs text-primary"><Mic className="h-5 w-5" /> Appointment</Link>
          <Button variant="ghost" className="h-16 flex-col gap-1 rounded-none text-xs text-primary" onClick={async () => { queryClient.clear(); await supabase.auth.signOut(); window.location.replace("/patient-app"); }}><UserRound className="h-5 w-5" /> Sign out</Button>
        </nav>}
      </div>
      <Toaster />
    </QueryClientProvider>
  );
}

const navItems: Array<{ label: string; to: "/admin" | "/doctor-portal" | "/dashboard" | "/patients" | "/appointments" | "/doctors" | "/reminders" | "/exports" | "/inbox" | "/my-appointments" | "/staff-accounts"; roles: ClinicRole[] }> = [
  { label: "Clinic admin", to: "/admin", roles: ["admin"] },
  { label: "Staff accounts", to: "/staff-accounts", roles: ["admin", "staff", "receptionist"] },
  { label: "Doctor portal", to: "/doctor-portal", roles: ["doctor"] },
  { label: "Dashboard", to: "/dashboard", roles: ["admin", "staff", "receptionist"] },
  { label: "Patient portal", to: "/my-appointments", roles: ["patient"] },
  { label: "Patients", to: "/patients", roles: ["admin", "staff", "doctor", "receptionist"] },
  { label: "Appointments", to: "/appointments", roles: ["admin", "staff", "doctor", "receptionist"] },
  { label: "Doctors", to: "/doctors", roles: ["admin"] },
  { label: "Reminders", to: "/reminders", roles: ["admin", "staff", "receptionist"] },
  { label: "WhatsApp inbox", to: "/inbox", roles: ["admin", "staff", "receptionist"] },
  { label: "Exports", to: "/exports", roles: ["admin", "staff", "receptionist"] },
];

function Header() {
  const [session, setSession] = useState<unknown>(null);
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { queryClient } = Route.useRouteContext();
  const accessQuery = useQuery({
    queryKey: ["my-access"],
    queryFn: () => getMyAccess(),
    enabled: Boolean(session),
  });

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });
    return () => listener.subscription.unsubscribe();
  }, []);

  const isAuthPage = pathname === "/auth";
  const isAuthenticated = !!session;
  const roles = accessQuery.data?.roles ?? [];
  const visibleNavItems = navItems.filter((item) => item.to !== "/my-appointments" && item.roles.some((role) => roles.includes(role)));

  async function handleSignOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    window.location.replace("/clinic-login");
  }

  return (
    <header className="sticky top-0 z-50 w-full border-b border-border/60 bg-card/80 backdrop-blur">
      <div className="container mx-auto flex h-16 items-center justify-between px-4 lg:px-8">
        <Link to="/" className="flex items-center gap-2 text-primary">
          <Sparkles className="h-6 w-6" />
          <span className="text-lg font-semibold tracking-tight">GlowCare Skin Clinic</span>
        </Link>

        {isAuthenticated && (
          <nav className="hidden 2xl:flex items-center gap-1">
            {visibleNavItems.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                activeProps={{ className: "text-primary bg-primary/10" }}
                className="px-3 py-2 rounded-md text-sm font-medium text-muted-foreground transition-colors hover:text-foreground hover:bg-accent"
              >
                {item.label}
              </Link>
            ))}
          </nav>
        )}

        <div className="flex items-center gap-2">
          {!isAuthenticated && (
            <Button asChild variant="ghost" size="sm" className="hidden sm:inline-flex">
              <Link to="/patient-app">Patient app</Link>
            </Button>
          )}
          {isAuthenticated ? (
            <div className="flex items-center gap-2">
              <WorkspaceSwitcher />
              <Button variant="ghost" size="sm" onClick={handleSignOut}>
                Sign out
              </Button>
            </div>
          ) : !isAuthPage ? (
            <Button asChild size="sm">
              <Link to="/clinic-login">Clinic sign in</Link>
            </Button>
          ) : null}

          {isAuthenticated && (
            <Sheet>
              <SheetTrigger asChild className="2xl:hidden">
                <Button variant="ghost" size="icon" aria-label="Open menu">
                  <Menu className="h-5 w-5" />
                </Button>
              </SheetTrigger>
              <SheetContent side="right" className="w-64">
                <nav className="flex flex-col gap-2 mt-6">
                  {visibleNavItems.map((item) => (
                    <Link
                      key={item.to}
                      to={item.to}
                      className="px-3 py-2 rounded-md text-sm font-medium text-foreground hover:bg-accent"
                    >
                      {item.label}
                    </Link>
                  ))}
                </nav>
              </SheetContent>
            </Sheet>
          )}
        </div>
      </div>
    </header>
  );
}

function Footer() {
  return (
    <footer className="border-t border-border/60 bg-card py-6">
      <div className="container mx-auto px-4 lg:px-8 text-center text-sm text-muted-foreground">
        GlowCare Skin Clinic &mdash; Thoughtful, modern skin care.
      </div>
    </footer>
  );
}
