import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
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
import { CalendarCheck, Sun, Moon, ArrowRight, Mic, MicOff, Trash2, MessageCircle } from "lucide-react";
import { clinicWhatsAppLink } from "@/lib/whatsapp-contact";
import { bookAppointment, getClinicDoctors, getSlotAvailability } from "@/lib/booking.functions";
import { formatSlot, todayISODate } from "@/lib/slots";
import { getClinicHours } from "@/lib/admin.functions";
import { hoursSummary } from "@/lib/clinic-hours";
import { getMyAccount } from "@/lib/clinic.functions";
import { supabase } from "@/integrations/supabase/client";
import { Link } from "@tanstack/react-router";
import { isRecordingSupported } from "@/lib/voice";
import { startVoiceRecording, serializeVoiceNote, type VoiceRecording } from "@/lib/voice-recorder";
import { VoiceAssistant } from "@/components/VoiceAssistant";
import { VapiVoiceCall } from "@/components/VapiVoiceCall";
import { callBookingDraft } from "@/lib/vapi-booking";

export const Route = createFileRoute("/book")({
  head: () => ({
    meta: [
      { title: "Book an Appointment — GlowCare Skin Clinic" },
      {
        name: "description",
        content:
          "Book a 30-minute GlowCare appointment online during the clinic's current opening hours.",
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
  const [preparingRecording, setPreparingRecording] = useState(false);
  const [voiceNote, setVoiceNote] = useState<VoiceRecording | null>(null);
  const [voiceUrl, setVoiceUrl] = useState("");
  const mounted = useRef(true);
  const stopListenRef = useRef<() => void>(() => {});

  useEffect(() => {
    mounted.current = true;
    supabase.auth.getSession().then(({ data }) => setSignedIn(Boolean(data.session)));
    setCanListen(isRecordingSupported());
    return () => {
      mounted.current = false;
      stopListenRef.current();
    };
  }, []);

  useEffect(() => {
    if (!voiceNote) {
      setVoiceUrl("");
      return;
    }
    const url = URL.createObjectURL(voiceNote.blob);
    setVoiceUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [voiceNote]);

  async function captureReason() {
    if (listening) {
      stopListenRef.current();
      return;
    }
    setPreparingRecording(true);
    try {
      const { finished, stop } = await startVoiceRecording();
      if (!mounted.current) {
        stop();
        await finished.catch(() => {});
        return;
      }
      stopListenRef.current = stop;
      setPreparingRecording(false);
      setListening(true);
      const recording = await finished;
      if (mounted.current) setVoiceNote(recording);
    } catch (error) {
      if (mounted.current)
        toast.error(error instanceof Error ? error.message : "Microphone unavailable");
    } finally {
      stopListenRef.current = () => {};
      if (mounted.current) {
        setListening(false);
        setPreparingRecording(false);
      }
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

  const hoursQuery = useQuery({
    queryKey: ["clinic-hours"],
    queryFn: () => getClinicHours(),
    refetchInterval: 15000,
  });

  const booking = useMutation({
    mutationFn: async () =>
      bookAppointment({
        data: {
          date,
          slot,
          ...(doctorId !== "any" ? { doctor_id: doctorId } : {}),
          notes,
          ...(voiceNote ? { voice_note: await serializeVoiceNote(voiceNote.blob) } : {}),
        },
      }),
    onSuccess: (result) => {
      toast.success(`Booked with ${result.doctor} on ${result.date} at ${result.time}`);
      setSlot("");
      setNotes("");
      setVoiceNote(null);
      slotsQuery.refetch();
      queryClient.invalidateQueries({ queryKey: ["my-appointments"] });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  if (signedIn === null) {
    return (
      <div className="flex min-h-[65vh] items-center justify-center text-sm text-muted-foreground">
        Checking your account…
      </div>
    );
  }

  if (signedIn === false) {
    return (
      <div className="container mx-auto flex min-h-[65vh] items-center justify-center px-4 py-10">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle>Sign in to book</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Your appointment will be securely linked to your GlowCare patient account.
            </p>
            <Button asChild className="w-full">
              <Link to="/auth">Sign in or create an account</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-10 lg:px-8">
      <div className="mx-auto max-w-2xl text-center">
        <h1 className="text-3xl font-bold text-foreground sm:text-4xl">Siya · Voice Chat Bot</h1>
        <p className="mt-3 text-muted-foreground">GlowCare Skin Clinic</p>
        <Button asChild variant="outline" className="mt-4">
          <a href={clinicWhatsAppLink()} target="_blank" rel="noopener noreferrer"><MessageCircle className="mr-2 h-4 w-4" />Message clinic on WhatsApp</a>
        </Button>
        <p className="mt-2 text-sm text-muted-foreground">WhatsApp contact is manual for now. Confirm your appointment below to save it in GlowCare.</p>
      </div>

      <div className="mx-auto mt-10 max-w-3xl space-y-8">
        {accountQuery.data?.isPatient && (
          <VapiVoiceCall
            onBooked={() => {
              void slotsQuery.refetch();
              void queryClient.invalidateQueries({ queryKey: ["my-appointments"] });
            }}
            onReview={(lines) => {
              const draft = callBookingDraft(lines, doctorsQuery.data ?? []);
              if (!draft.date && !draft.slot && !draft.doctor && !draft.notes) {
                toast.error("No appointment details were heard. Please try the call again or use the form below.");
                return;
              }
              if (draft.date) setDate(draft.date);
              setSlot(draft.slot ?? "");
              if (draft.doctor) setDoctorId(draft.doctor.id);
              if (draft.notes) setNotes(draft.notes);
              document
                .getElementById("appointment-details")
                ?.scrollIntoView({ behavior: "smooth" });
              const missing = [
                !draft.date && "date",
                !draft.slot && "time",
                !draft.doctor && "doctor",
                !draft.notes && "visit reason",
              ].filter(Boolean).join(", ");
              toast.info(missing
                ? `Some details still need attention: ${missing}. Complete them below before confirming.`
                : "Review the date, doctor and time, then confirm your appointment.");
            }}
          />
        )}
        {accountQuery.data?.isPatient && accountQuery.data.profile?.id && (
          <VoiceAssistant
            key={accountQuery.data.profile.id}
            patientId={accountQuery.data.profile.id}
            onBooked={() => {
              void slotsQuery.refetch();
              void queryClient.invalidateQueries({ queryKey: ["my-appointments"] });
            }}
          />
        )}
        <Card id="appointment-details">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CalendarCheck className="h-5 w-5 text-primary" />
              Appointment details
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="rounded-md border border-border bg-muted/40 p-4 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span>
                  Booking for{" "}
                  <strong className="text-foreground">
                    {accountQuery.data?.profile?.full_name ||
                      accountQuery.data?.profile?.email ||
                      "your patient account"}
                  </strong>
                </span>
                <Button asChild variant="ghost" size="sm">
                  <Link to="/my-appointments">
                    Patient portal <ArrowRight className="ml-1 h-4 w-4" />
                  </Link>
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
                (hoursQuery.data ?? []).map((hours) => (
                  <div key={hours.label}>
                    <div className="mb-2 flex items-center gap-2 text-sm font-medium text-muted-foreground">
                      {hours.label === "Morning" ? (
                        <Sun className="h-4 w-4" />
                      ) : (
                        <Moon className="h-4 w-4" />
                      )}
                      {hours.label} ({formatSlot(hours.start)} – {formatSlot(hours.end)})
                    </div>
                    <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                      {(slotsQuery.data ?? [])
                        .filter((s) => s.slot >= hours.start && s.slot < hours.end)
                        .map((s) => (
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

            {hoursQuery.isError && (
              <p role="alert" className="text-sm text-destructive">
                Clinic hours could not be loaded.
              </p>
            )}
            {hoursQuery.data?.length === 0 && (
              <p className="text-sm text-muted-foreground">{hoursSummary([])}</p>
            )}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-3">
                <Label htmlFor="notes">Reason for visit (optional)</Label>
                <Button
                  type="button"
                  size="sm"
                  variant={listening ? "default" : "outline"}
                  onClick={captureReason}
                  disabled={!canListen || preparingRecording || booking.isPending}
                >
                  {listening ? (
                    <MicOff className="mr-2 h-4 w-4" />
                  ) : (
                    <Mic className="mr-2 h-4 w-4" />
                  )}
                  {preparingRecording
                    ? "Opening microphone…"
                    : listening
                      ? "Stop recording"
                      : "Record voice note"}
                </Button>
              </div>
              <Textarea
                id="notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={3}
                placeholder="For example: acne consultation"
              />
              {listening && (
                <p role="status" className="text-xs font-medium text-primary">
                  Recording…
                </p>
              )}
              {voiceNote && !listening && (
                <div className="flex flex-wrap items-center gap-2">
                  <audio
                    src={voiceUrl}
                    controls
                    aria-label="Voice note preview"
                    className="h-10 w-full max-w-72"
                  />
                  <span className="text-xs text-muted-foreground">{voiceNote.duration}s</span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="Remove voice note"
                    title="Remove voice note"
                    disabled={booking.isPending}
                    onClick={() => setVoiceNote(null)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              )}
              {!canListen && (
                <p className="text-xs text-muted-foreground">
                  Voice input is unavailable in this browser. You can type instead.
                </p>
              )}
            </div>

            <Button
              className="w-full"
              disabled={
                !accountQuery.data?.isPatient ||
                !slot ||
                booking.isPending ||
                listening ||
                preparingRecording
              }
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
