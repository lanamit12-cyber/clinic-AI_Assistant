import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Bot, CheckCheck, ExternalLink, MessageCircle, Search, Send, UserRound } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Textarea } from "@/components/ui/textarea";
import {
  getWhatsAppInbox,
  getWhatsAppMessages,
  markWhatsAppConversationRead,
  sendWhatsAppInboxReply,
  setWhatsAppManualMode,
} from "@/lib/whatsapp.functions";

export const Route = createFileRoute("/_authenticated/inbox")({
  head: () => ({
    meta: [
      { title: "WhatsApp Inbox — GlowCare" },
      { name: "description", content: "Securely review and reply to GlowCare patient WhatsApp conversations." },
      { property: "og:title", content: "WhatsApp Inbox — GlowCare" },
      { property: "og:description", content: "Securely review and reply to GlowCare patient WhatsApp conversations." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: WhatsAppInboxPage,
});

function timeLabel(value: string) {
  return new Date(value).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function WhatsAppInboxPage() {
  const queryClient = useQueryClient();
  const [selectedPhone, setSelectedPhone] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [reply, setReply] = useState("");
  const inboxQuery = useQuery({
    queryKey: ["whatsapp-inbox"],
    queryFn: () => getWhatsAppInbox(),
    refetchInterval: 8_000,
  });
  const messagesQuery = useQuery({
    queryKey: ["whatsapp-messages", selectedPhone],
    queryFn: () => getWhatsAppMessages({ data: { phone: selectedPhone ?? "" } }),
    enabled: Boolean(selectedPhone),
    refetchInterval: 5_000,
  });

  const conversations = inboxQuery.data ?? [];
  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return conversations;
    return conversations.filter((item) =>
      `${item.patientName ?? ""} ${item.displayPhone} ${item.lastMessage}`.toLowerCase().includes(term),
    );
  }, [conversations, search]);
  const selected = conversations.find((item) => item.phone === selectedPhone) ?? null;

  useEffect(() => {
    if (!selectedPhone && conversations[0]) setSelectedPhone(conversations[0].phone);
  }, [conversations, selectedPhone]);

  useEffect(() => {
    if (!selectedPhone) return;
    markWhatsAppConversationRead({ data: { phone: selectedPhone } })
      .then(() => queryClient.invalidateQueries({ queryKey: ["whatsapp-inbox"] }))
      .catch(() => undefined);
  }, [selectedPhone, messagesQuery.data?.length, queryClient]);

  const sendReply = useMutation({
    mutationFn: (body: string) => sendWhatsAppInboxReply({ data: { phone: selectedPhone ?? "", body } }),
    onSuccess: async () => {
      setReply("");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["whatsapp-inbox"] }),
        queryClient.invalidateQueries({ queryKey: ["whatsapp-messages", selectedPhone] }),
      ]);
      toast.success("Reply sent");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const manualMode = useMutation({
    mutationFn: (enabled: boolean) => setWhatsAppManualMode({ data: { phone: selectedPhone ?? "", manualMode: enabled } }),
    onSuccess: async (result) => {
      await queryClient.invalidateQueries({ queryKey: ["whatsapp-inbox"] });
      toast.success(result.manualMode ? "Siya paused for this chat" : "Siya is answering this chat again");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  function submitReply() {
    const body = reply.trim();
    if (!selectedPhone || !body || sendReply.isPending) return;
    sendReply.mutate(body);
  }

  return (
    <div className="container mx-auto px-4 py-6 lg:px-8 lg:py-8">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold text-foreground">WhatsApp inbox</h1>
          <p className="mt-1 text-sm text-muted-foreground">Patient questions and Siya booking conversations in one place.</p>
        </div>
        <Badge variant="secondary" className="gap-1.5"><MessageCircle className="h-3.5 w-3.5" />{conversations.length} conversations</Badge>
      </div>

      <div className="grid min-h-[620px] overflow-hidden rounded-lg border border-border bg-card md:grid-cols-[320px_minmax(0,1fr)]">
        <aside className={`${selectedPhone ? "hidden md:flex" : "flex"} min-h-0 flex-col border-r border-border`}>
          <div className="border-b border-border p-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search conversations" className="pl-9" />
            </div>
          </div>
          <ScrollArea className="h-[560px]">
            {inboxQuery.isLoading ? (
              <p className="p-5 text-sm text-muted-foreground">Loading conversations…</p>
            ) : filtered.length === 0 ? (
              <div className="p-8 text-center">
                <MessageCircle className="mx-auto h-8 w-8 text-muted-foreground" />
                <p className="mt-3 text-sm font-medium">No patient messages yet</p>
                <p className="mt-1 text-xs text-muted-foreground">Incoming WhatsApp messages will appear here.</p>
              </div>
            ) : filtered.map((item) => (
              <button
                type="button"
                key={item.phone}
                onClick={() => setSelectedPhone(item.phone)}
                className={`flex w-full gap-3 border-b border-border p-4 text-left transition-colors hover:bg-accent ${selectedPhone === item.phone ? "bg-accent" : "bg-card"}`}
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary"><UserRound className="h-5 w-5" /></span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-semibold">{item.patientName ?? item.displayPhone}</span>
                    <span className="shrink-0 text-[11px] text-muted-foreground">{timeLabel(item.lastMessageAt)}</span>
                  </span>
                  <span className="mt-1 flex items-center gap-2">
                    <span className="min-w-0 flex-1 truncate text-xs text-muted-foreground">{item.lastDirection === "outbound" ? "You: " : ""}{item.lastMessage}</span>
                    {item.unreadCount > 0 && <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground">{item.unreadCount}</span>}
                  </span>
                </span>
              </button>
            ))}
          </ScrollArea>
        </aside>

        <section className={`${selectedPhone ? "flex" : "hidden md:flex"} min-h-0 flex-col`}>
          {!selected ? (
            <div className="flex flex-1 items-center justify-center p-8 text-center text-sm text-muted-foreground">Select a conversation to read patient messages.</div>
          ) : (
            <>
              <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
                <div className="flex min-w-0 items-center gap-3">
                  <Button variant="ghost" size="icon" className="md:hidden" onClick={() => setSelectedPhone(null)} aria-label="Back to conversations"><ArrowLeft className="h-5 w-5" /></Button>
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{selected.patientName ?? selected.displayPhone}</p>
                    <p className="text-xs text-muted-foreground">{selected.patientName ? selected.displayPhone : "Patient is not linked to a GlowCare account"}</p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {selected.patientId && <Button asChild size="sm" variant="outline"><Link to="/patients/$id" params={{ id: selected.patientId }}>Patient <ExternalLink className="ml-1 h-3.5 w-3.5" /></Link></Button>}
                  <Button size="sm" variant={selected.manualMode ? "default" : "outline"} onClick={() => manualMode.mutate(!selected.manualMode)} disabled={manualMode.isPending}>
                    <Bot className="mr-1.5 h-4 w-4" />{selected.manualMode ? "Resume Siya" : "Take over"}
                  </Button>
                </div>
              </div>

              <ScrollArea className="h-[450px] flex-1 bg-muted/30 p-4">
                <div className="space-y-3 pr-4">
                  {(messagesQuery.data ?? []).map((message) => {
                    const inbound = message.direction === "inbound";
                    return (
                      <div key={message.id} className={`flex ${inbound ? "justify-start" : "justify-end"}`}>
                        <div className={`max-w-[82%] rounded-lg px-3 py-2 ${inbound ? "border border-border bg-card text-card-foreground" : "bg-primary text-primary-foreground"}`}>
                          <p className="whitespace-pre-wrap break-words text-sm">{message.body ?? "Unsupported message"}</p>
                          <p className={`mt-1 flex items-center justify-end gap-1 text-[10px] ${inbound ? "text-muted-foreground" : "text-primary-foreground/75"}`}>
                            {timeLabel(message.created_at)}{!inbound && <CheckCheck className="h-3 w-3" />}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </ScrollArea>

              <div className="border-t border-border p-3">
                {!selected.manualMode && <p className="mb-2 text-xs text-muted-foreground">Siya is answering automatically. Sending a reply pauses Siya for this chat.</p>}
                <div className="flex items-end gap-2">
                  <Textarea
                    value={reply}
                    onChange={(event) => setReply(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" && !event.shiftKey) {
                        event.preventDefault();
                        submitReply();
                      }
                    }}
                    placeholder="Write a reply…"
                    className="max-h-32 min-h-11 resize-none"
                  />
                  <Button size="icon" onClick={submitReply} disabled={!reply.trim() || sendReply.isPending} aria-label="Send reply"><Send className="h-4 w-4" /></Button>
                </div>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}