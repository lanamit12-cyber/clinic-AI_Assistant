import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useRouterState } from "@tanstack/react-router";
import {
  CalendarDays,
  Check,
  LayoutDashboard,
  Repeat2,
  ShieldCheck,
  Stethoscope,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { supabase } from "@/integrations/supabase/client";
import { getMyAccess } from "@/lib/clinic.functions";
import { workspacePaths, type WorkspacePath } from "@/lib/access";

const workspaceDetails: Record<WorkspacePath, { label: string; description: string; icon: LucideIcon }> = {
  "/my-appointments": {
    label: "Patient portal",
    description: "Your bookings and visit history",
    icon: CalendarDays,
  },
  "/dashboard": {
    label: "Reception dashboard",
    description: "Clinic appointments and patient messages",
    icon: LayoutDashboard,
  },
  "/doctor-portal": {
    label: "Doctor portal",
    description: "Your assigned patients and schedule",
    icon: Stethoscope,
  },
  "/admin": {
    label: "Clinic admin",
    description: "Doctors, hours, and staff approvals",
    icon: ShieldCheck,
  },
};

export function WorkspaceSwitcher() {
  const [hasSession, setHasSession] = useState(false);
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const accessQuery = useQuery({
    queryKey: ["my-access"],
    queryFn: () => getMyAccess(),
    enabled: hasSession,
  });

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => setHasSession(Boolean(data.session)));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setHasSession(Boolean(session));
    });
    return () => listener.subscription.unsubscribe();
  }, []);

  const paths = workspacePaths(accessQuery.data?.roles ?? []);
  if (paths.length < 2) return null;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" aria-label="Switch account area">
          <Repeat2 className="h-4 w-4" />
          <span className="hidden sm:inline">Switch area</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-72">
        <DropdownMenuLabel>
          <span className="block">Your account areas</span>
          <span className="mt-0.5 block truncate text-xs font-normal text-muted-foreground">
            {accessQuery.data?.profile?.email}
          </span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {paths.map((path) => {
          const { label, description, icon: Icon } = workspaceDetails[path];
          const active = pathname === path;
          return (
            <DropdownMenuItem key={path} asChild>
              <Link to={path} className="flex cursor-pointer items-start gap-3 px-2 py-3" aria-current={active ? "page" : undefined}>
                <Icon className="mt-0.5 h-4 w-4 text-primary" />
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">{label}</span>
                  <span className="block text-xs text-muted-foreground">{description}</span>
                </span>
                {active && <Check className="mt-0.5 h-4 w-4 text-primary" />}
              </Link>
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
