import { createFileRoute } from "@tanstack/react-router";
import { StaffLogin } from "@/components/StaffLogin";
export const Route = createFileRoute("/auth/admin")({
  head: () => ({
    meta: [
      { title: "Admin Sign In — GlowCare Skin Clinic" },
      { name: "description", content: "Secure clinic administrator sign-in for GlowCare." },
      { property: "og:title", content: "Admin Sign In — GlowCare Skin Clinic" },
      { property: "og:description", content: "Access GlowCare clinic administration." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => <StaffLogin role="admin" />,
});
