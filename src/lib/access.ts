export type ClinicRole = "admin" | "staff" | "doctor" | "receptionist" | "patient";

export const staffRoles: ClinicRole[] = ["admin", "staff", "doctor", "receptionist"];

export function landingPath(roles: ClinicRole[]): "/doctor-portal" | "/dashboard" | "/my-appointments" | "/auth" {
  if (roles.includes("doctor")) return "/doctor-portal";
  if (roles.some((role) => staffRoles.includes(role))) return "/dashboard";
  if (roles.includes("patient")) return "/my-appointments";
  return "/auth";
}

export function canOpenStaffPath(pathname: string, roles: ClinicRole[]): boolean {
  const isAdmin = roles.includes("admin");
  const isReception = isAdmin || roles.includes("staff") || roles.includes("receptionist");
  const isDoctor = roles.includes("doctor");
  if (pathname === "/doctor-portal") return isDoctor;
  if (pathname === "/dashboard") return isReception;

  if (pathname === "/my-appointments") return roles.includes("patient");
  if (pathname === "/doctors" || pathname === "/admin") return isAdmin;
  if (pathname === "/reminders" || pathname === "/exports" || pathname === "/inbox" || pathname === "/staff-accounts") return isReception;
  if (pathname === "/dashboard" || pathname === "/appointments" || pathname.startsWith("/patients")) {
    return isReception || isDoctor;
  }
  return true;
}
