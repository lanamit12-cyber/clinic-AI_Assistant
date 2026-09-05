import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useRef, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CalendarCheck, MessageCircle, Send, Sun, Moon } from "lucide-react";
import {
  assistantChat,
  bookAppointment,
  getClinicDoctors,
  getSlotAvailability,
} from "@/lib/booking.functions";
import { sessionOf, todayISODate } from "@/lib/slots";

export const Route = createFileRoute("/book")({
  head: () => ({
    meta: [
      { title: "Book an Appointment — Clinic Assistant" },
      {
        name: "description",
        content:
          "Book a 30-minute clinic appointment online. Morning 10:30 AM–2:30 PM, evening 6:30 PM–10:00 PM.",
      },
      { property: "og:title", content: "Book an Appointment — Clinic Assistant" },
      {
        property: "og:description",
        content: "Choose a doctor, pick a free 30-minute slot, and confirm your visit in seconds.",
      },
    ],
  }),
  component: BookPage,
});

function BookPage() {
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [notes, setNotes] = useState("");
  const [date, setDate] = useState(todayISODate());
  const [doctorId, setDoctorId] = useState<string>("any");
  const [slot, setSlot] = useState<string>("");

  const doctorsQuery = useQuery({
    queryKey: ["clinic-doctors"],
    queryFn: () => getClinicDoctors(),
  });

  const slotsQuery = useQuery({
    queryKey: ["slots", date, doctorId],
    queryFn: () =>
      getSlotAvailability({
        data: { date, ...(doctorId !== "any" ? { doctor_id: doctorId } : {}) },
      }),
  });

  const grouped = useMemo(() => {
    const slots = slotsQuery.data ?? [];
    return {
      Morning: slots.filter((s) => sessionOf(s.slot) === "Morning"),
      Evening: slots.filter((s) => sessionOf(s.slot) === "Evening"),
    };
  }, [slotsQuery.data]);

  const booking = useMutation({
    mutationFn: () =>
      bookAppointment({
        data: {
          full_name: fullName,
          phone,
          email,
          date,
          slot,
          ...(doctorId !== "any" ? { doctor_id: doctorId } : {}),
          notes,
        },
      }),
    onSuccess: (result) => {
      toast.success(`Booked with ${result.doctor} on ${result.date} at ${result.time}`);
      setSlot("");
      setNotes("");
      slotsQuery.refetch();
    },
    onError: (error: Error) => toast.error(error.message),
  });

  return (
    <div className="container mx-auto px-4 py-10 lg:px-8">
      <div className="mx-auto max-w-2xl text-center">
        <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
          Book an appointment
        </h1>
        <p className="mt-3 text-muted-foreground">
          30-minute visits. Morning 10:30 AM – 2:30 PM, evening 6:30 PM – 10:00 PM.
        </p>
      </div>

      <div className="mt-10 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CalendarCheck className="h-5 w-5 text-primary" />
              Your details
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="name">Full name</Label>
                <Input id="name" value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Priya Sharma" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="phone">Phone</Label>
                <Input id="phone" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 98765 43210" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="email">Email (optional)</Label>
                <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="date">Date</Label>
                <Input
                  id="date"
                  type="date"
                  min={todayISODate()}
                  value={date}
                  onChange={(e) => {
                    setDate(e.target.value);
                    setSlot("");
                  }}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Doctor</Label>
              <Select
                value={doctorId}
                onValueChange={(v) => {
                  setDoctorId(v);
                  setSlot("");
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Any available doctor" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="any">Any available doctor</SelectItem>
                  {(doctorsQuery.data ?? []).map((d) => (
                    <SelectItem key={d.id} value={d.id}>
                      {d.full_name} — {d.specialty}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-4">
              <Label>Pick a time</Label>
              {slotsQuery.isLoading ? (
                <p className="text-sm text-muted-foreground">Loading times…</p>
              ) : (
                (["Morning", "Evening"] as const).map((session) => (
                  <div key={session}>
                    <div className="mb-2 flex items-center gap-2 text-sm font-medium text-muted-foreground">
                      {session === "Morning" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                      {session === "Morning" ? "Morning (10:30 AM – 2:30 PM)" : "Evening (6:30 PM – 10:00 PM)"}
                    </div>
                    <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                      {grouped[session].map((s) => (
                        <Button
                          key={s.slot}
                          type="button"
                          size="sm"
                          variant={slot === s.slot ? "default" : "outline"}
                          disabled={!s.available}
                          onClick={() => setSlot(s.slot)}
                        >
                          {s.label}
                        </Button>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="notes">Anything the doctor should know? (optional)</Label>
              <Textarea id="notes" value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} />
            </div>

            <Button
              className="w-full"
              disabled={!fullName || !slot || booking.isPending}
              onClick={() => booking.mutate()}
            >
              {booking.isPending ? "Booking…" : "Confirm appointment"}
            </Button>
          </CardContent>
        </Card>

        <AssistantPanel />
      </div>
    </div>
  );
}

type ChatMessage = { role: "user" | "assistant"; content: string };

function AssistantPanel() {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: "assistant",
      content:
        "Hi! I can book your appointment for you. Just tell me your name, phone number and when you'd like to come in.",
    },
  ]);
  const [input, setInput] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);

  const chat = useMutation({
    mutationFn: (next: ChatMessage[]) => assistantChat({ data: { messages: next } }),
    onSuccess: (result) => {
      setMessages((prev) => [...prev, { role: "assistant", content: result.reply }]);
      requestAnimationFrame(() => scrollRef.current?.scrollTo({ top: 999999 }));
    },
    onError: () =>
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: "Sorry, I couldn't reach the clinic system. Please use the form." },
      ]),
  });

  function send() {
    const text = input.trim();
    if (!text || chat.isPending) return;
    const next = [...messages, { role: "user" as const, content: text }];
    setMessages(next);
    setInput("");
    chat.mutate(next);
  }

  return (
    <Card className="flex h-[620px] flex-col">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <MessageCircle className="h-5 w-5 text-primary" />
          Booking assistant
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-3 overflow-hidden">
        <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto pr-1">
          {messages.map((m, i) => (
            <div
              key={i}
              className={
                m.role === "user"
                  ? "ml-auto max-w-[85%] rounded-lg bg-primary px-3 py-2 text-sm text-primary-foreground"
                  : "mr-auto max-w-[85%] rounded-lg bg-muted px-3 py-2 text-sm text-foreground"
              }
            >
              {m.content}
            </div>
          ))}
          {chat.isPending && (
            <div className="mr-auto rounded-lg bg-muted px-3 py-2 text-sm text-muted-foreground">Typing…</div>
          )}
        </div>
        <div className="flex gap-2">
          <Input
            value={input}
            placeholder="Book me for tomorrow evening"
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") send();
            }}
          />
          <Button size="icon" onClick={send} disabled={chat.isPending} aria-label="Send message">
            <Send className="h-4 w-4" />
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
