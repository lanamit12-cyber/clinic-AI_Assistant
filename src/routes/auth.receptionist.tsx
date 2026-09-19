import { createFileRoute } from "@tanstack/react-router";
import { StaffLogin } from "@/components/StaffLogin";

export const Route = createFileRoute("/auth/receptionist")({
  head: () => ({ meta: [
    { title: "Receptionist Sign In — GlowCare Skin Clinic" },
    { name: "description", content: "Secure receptionist access to GlowCare clinic operations." },
    { property: "og:title", content: "Receptionist Sign In — GlowCare Skin Clinic" },
    { property: "og:description", content: "Secure receptionist access to GlowCare clinic operations." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: () => <StaffLogin role="receptionist" />,
});
