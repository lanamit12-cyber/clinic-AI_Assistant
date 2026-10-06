import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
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
import { CalendarCheck, Sun, Moon, ArrowRight, Mic, MicOff } from "lucide-react";
import {
  bookAppointment,
  getClinicDoctors,
  getSlotAvailability,
} from "@/lib/booking.functions";
import { sessionOf, todayISODate } from "@/lib/slots";
import { getMyAccount } from "@/lib/clinic.functions";
import { supabase } from "@/integrations/supabase/client";
import { Link } from "@tanstack/react-router";
import { isListeningSupported, listenOnce } from "@/lib/voice";

export const Route = createFileRoute("/book")({
  head: () => ({
    meta: [
      { title: "Book an Appointment — GlowCare Skin Clinic" },
      {
        name: "description",
        content:
          "Book a 30-minute clinic appointment online. Morning 10:30 AM–2:30 PM, evening 6:30 PM–10:00 PM.",
      },
      { property: "og:title", content: "Book an Appointment — GlowCare Skin Clinic" },
      {
        property: "og:description",
        content: "Choose a doctor, pick a free 30-minute slot, and confirm your visit in seconds.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: BookPage,
});

function BookPage() {
  const queryClient = useQueryClient();
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [notes, setNotes] = useState("");
  const [date, setDate] = useState(todayISODate());
  const [doctorId, setDoctorId] = useState<string>("any");
  const [slot, setSlot] = useState<string>("");
  const [listening, setListening] = useState(false);
  const [canListen, setCanListen] = useState(false);
  const stopListenRef = useRef<() => void>(() => {});

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSignedIn(Boolean(data.session)));
    setCanListen(isListeningSupported());
    return () => stopListenRef.current();
  }, []);

  async function captureReason() {
    if (listening) {
      stopListenRef.current();
      setListening(false);
      return;
    }
    setListening(true);
    try {
      const { promise, stop } = listenOnce("en-IN");
      stopListenRef.current = stop;
      const heard = await promise;
      if (heard) setNotes((current) => current ? `${current} ${heard}` : heard);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Microphone unavailable");
    } finally {
      stopListenRef.current = () => {};
      setListening(false);
    }
  }

  const accountQuery = useQuery({
    queryKey: ["my-account"],
    queryFn: () => getMyAccount(),
    enabled: signedIn === true,
  });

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
    enabled: signedIn === true,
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
      queryClient.invalidateQueries({ queryKey: ["my-appointments"] });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  if (signedIn === null) {
    return <div className="flex min-h-[65vh] items-center justify-center text-sm text-muted-foreground">Checking your account…</div>;
  }

  if (signedIn === false) {
    return (
      <div className="container mx-auto flex min-h-[65vh] items-center justify-center px-4 py-10">
        <Card className="w-full max-w-md">
          <CardHeader><CardTitle>Sign in to book</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">Your appointment will be securely linked to your GlowCare patient account.</p>
            <Button asChild className="w-full"><Link to="/auth">Sign in or create an account</Link></Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-10 lg:px-8">
      <div className="mx-auto max-w-2xl text-center">
        <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
          Book your appointment
        </h1>
        <p className="mt-3 text-muted-foreground">
          Choose a doctor and time, then type or speak your visit reason. No AI credits are needed.
        </p>
      </div>

      <div className="mx-auto mt-10 max-w-3xl">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CalendarCheck className="h-5 w-5 text-primary" />
              Appointment details
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="rounded-md border border-border bg-muted/40 p-4 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span>Booking for <strong className="text-foreground">{accountQuery.data?.profile?.full_name || accountQuery.data?.profile?.email || "your patient account"}</strong></span>
                <Button asChild variant="ghost" size="sm">
                  <Link to="/my-appointments">Patient portal <ArrowRight className="ml-1 h-4 w-4" /></Link>
                </Button>
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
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
              <div className="flex items-center justify-between gap-3">
                <Label htmlFor="notes">Reason for visit (optional)</Label>
                <Button
                  type="button"
                  size="sm"
                  variant={listening ? "default" : "outline"}
                  onClick={captureReason}
                  disabled={!canListen}
                >
                  {listening ? <MicOff className="mr-2 h-4 w-4" /> : <Mic className="mr-2 h-4 w-4" />}
                  {listening ? "Stop listening" : "Speak reason"}
                </Button>
              </div>
              <Textarea id="notes" value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} placeholder="For example: acne consultation" />
              {listening && <p className="text-xs font-medium text-primary">Listening…</p>}
              {!canListen && <p className="text-xs text-muted-foreground">Voice input is unavailable in this browser. You can type instead.</p>}
            </div>

            <Button
              className="w-full"
              disabled={!accountQuery.data?.isPatient || !slot || booking.isPending}
              onClick={() => booking.mutate()}
            >
              {booking.isPending ? "Booking…" : "Confirm appointment"}
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

