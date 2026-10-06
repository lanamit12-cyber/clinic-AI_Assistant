import { createFileRoute, Link } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Check, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { getReceptionistRequests, reviewReceptionistRequest } from "@/lib/receptionist.functions";

const requestsQuery = queryOptions({ queryKey: ["receptionist-requests"], queryFn: () => getReceptionistRequests(), refetchInterval: 15000 });
export const Route = createFileRoute("/_authenticated/staff-accounts")({
  head: () => ({ meta: [
    { title: "Receptionist Approvals — GlowCare Skin Clinic" },
    { name: "description", content: "Review receptionist access requests for GlowCare." },
    { property: "og:title", content: "Receptionist Approvals — GlowCare Skin Clinic" },
    { property: "og:description", content: "Secure clinic approval for reception accounts." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  loader: ({ context }) => context.queryClient.ensureQueryData(requestsQuery),
  errorComponent: () => <div className="p-8">Clinic approval access is required. <Link to="/clinic-login" className="text-primary">Clinic sign in</Link></div>,
  notFoundComponent: () => <div className="p-8">Request not found.</div>,
  component: StaffAccounts,
});
function StaffAccounts() {
  const { data } = useSuspenseQuery(requestsQuery);
  const queryClient = useQueryClient();
  const review = useMutation({ mutationFn: (input: { userId: string; approve: boolean }) => reviewReceptionistRequest({ data: input }), onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ["receptionist-requests"] }); toast.success("Request reviewed."); }, onError: (error) => toast.error(error.message) });
  return <div className="container mx-auto max-w-3xl px-5 py-10"><h1 className="text-3xl font-semibold">Receptionist approvals</h1><div className="mt-8 divide-y divide-border border-y border-border">
    {data.length === 0 && <p className="py-8 text-muted-foreground">No pending requests.</p>}
    {data.map((request) => <div key={request.user_id} className="flex flex-wrap items-center justify-between gap-4 py-5"><div className="min-w-0"><p className="break-all font-medium">{request.email}</p><p className="mt-1 text-sm text-muted-foreground">Pending clinic approval</p></div><div className="flex gap-2"><Button disabled={review.isPending} onClick={() => review.mutate({ userId: request.user_id, approve: true })}><Check className="h-4 w-4" />Approve</Button><Button variant="outline" disabled={review.isPending} onClick={() => review.mutate({ userId: request.user_id, approve: false })}><X className="h-4 w-4" />Decline</Button></div></div>)}
  </div></div>;
}