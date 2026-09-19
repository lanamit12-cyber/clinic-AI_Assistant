import { createFileRoute } from "@tanstack/react-router";
import { StaffLogin } from "@/components/StaffLogin";

export const Route = createFileRoute("/auth/doctor")({
  head: () => ({ meta: [
    { title: "Doctor Sign In — GlowCare Skin Clinic" },
    { name: "description", content: "Secure doctor access to assigned GlowCare appointments and patients." },
    { property: "og:title", content: "Doctor Sign In — GlowCare Skin Clinic" },
    { property: "og:description", content: "Secure doctor access to assigned GlowCare appointments and patients." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: () => <StaffLogin role="doctor" />,
});
