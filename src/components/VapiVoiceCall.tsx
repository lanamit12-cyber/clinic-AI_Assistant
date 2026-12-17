import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useMutation } from "@tanstack/react-query";
import { Phone, PhoneOff, Mic, MicOff, Volume2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { getVapiConfig } from "@/lib/vapi.functions";
import { playRemoteCallTrack, primeCallAudio, resumeCallAudio, type CallAudioClient } from "@/lib/vapi-audio";
import { LANGUAGES, type LanguageCode } from "@/lib/clinic-config";
import { vapiAssistantOverrides } from "@/lib/vapi-assistant";
import type { AssistantOverrides } from "@vapi-ai/web/api";
import { processLiveBooking } from "@/lib/booking.functions";

type VapiClient = CallAudioClient & {
  audioPlayerBuild: (track: MediaStreamTrack, participantId: string, volume: number | null) => Promise<HTMLAudioElement>;
  start: (assistantId: string, overrides?: AssistantOverrides) => Promise<unknown>;
  stop: () => void;
  say: (message: string, endCallAfterSpoken?: boolean) => void;
  setMuted: (muted: boolean) => void;
  on: (event: string, handler: (...args: never[]) => void) => void;
  removeAllListeners?: () => void;
};
import type { CallLine } from "@/lib/vapi-booking";

export function VapiVoiceCall({ onReview, onBooked }: { onReview: (lines: CallLine[]) => void; onBooked?: () => void }) {
  const loadConfig = useServerFn(getVapiConfig);
  const saveCall = useServerFn(processLiveBooking);
  const vapiRef = useRef<VapiClient | null>(null);
  const startTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const recoveryPlayerRef = useRef<HTMLAudioElement | null>(null);
  const [status, setStatus] = useState<"idle" | "connecting" | "live">("idle");
  const [speaking, setSpeaking] = useState(false);
  const [muted, setMuted] = useState(false);
  const [error, setError] = useState("");
  const [audioError, setAudioError] = useState("");
  const [language, setLanguage] = useState<LanguageCode>("en");
  const [lines, setLines] = useState<CallLine[]>([]);
  const linesRef = useRef<CallLine[]>([]);
  const activeLanguage = useRef<LanguageCode>("en");
  const bookedRef = useRef(false);
  const generation = useRef(0);
  const workRef = useRef<Promise<void>>(Promise.resolve());
  const [receipt, setReceipt] = useState("");
  const callBooking = useMutation({ mutationFn: saveCall });
  const saveRef = useRef(callBooking.mutateAsync);
  saveRef.current = callBooking.mutateAsync;
  const bookedCallback = useRef(onBooked);
  bookedCallback.current = onBooked;

  function processTranscript(snapshot: CallLine[], callGeneration: number) {
    workRef.current = workRef.current.then(async () => {
      if (bookedRef.current || generation.current !== callGeneration) return;
      const result = await saveRef.current({ data: {
        language: activeLanguage.current,
        lines: snapshot.filter((line) => line.role === "user" || line.role === "assistant")
          .map((line) => ({ role: line.role === "user" ? "user" as const : "assistant" as const, text: line.text })),
      } });
      if (generation.current !== callGeneration) return;
      if (result.booked) {
        bookedRef.current = true;
        setReceipt(result.reply);
        bookedCallback.current?.();
      }
      if (result.reply) {
        const reply = { role: "assistant", text: result.reply };
        linesRef.current = [...linesRef.current, reply];
        setLines([...linesRef.current]);
        vapiRef.current?.say(result.reply.replace(/Booking ID:.*$/i, ""), result.booked);
      }
    }).catch(() => {
      setError("The appointment could not be saved. Please choose another time or try again.");
    });
  }

  useEffect(
    () => () => {
      if (startTimeoutRef.current) clearTimeout(startTimeoutRef.current);
      vapiRef.current?.stop();
      generation.current += 1;
      vapiRef.current?.removeAllListeners?.();
      recoveryPlayerRef.current?.remove();
      recoveryPlayerRef.current = null;
    },
    [],
  );

  async function start() {
    setError("");
    setAudioError("");
    setStatus("connecting");
    generation.current += 1;
    bookedRef.current = false;
    activeLanguage.current = language;
    setReceipt("");
    linesRef.current = [];
    try {
      const primed = primeCallAudio(recoveryPlayerRef.current);
      recoveryPlayerRef.current = primed.player;
      void primed.started.catch(() => {
        if (recoveryPlayerRef.current === primed.player && !primed.player.srcObject)
          setAudioError("When the call connects, tap Enable speaker to hear Siya.");
      });
      const config = await loadConfig();
      if (!vapiRef.current) {
        // Load the self-contained browser build without re-bundling its Node-named dependencies.
        const sdkUrl = "/vendor/vapi-2.7.1.js";
        const module = await import(/* @vite-ignore */ sdkUrl);
        const exported = module.default as unknown;
        const Vapi = (
          typeof exported === "function" ? exported : (exported as { default: unknown }).default
        ) as new (key: string) => VapiClient;
        const vapi = new Vapi(config.publicKey);
        vapi.audioPlayerBuild = (track, participantId, volume) =>
          playRemoteCallTrack(recoveryPlayerRef.current, track, participantId, volume).then((player) => {
            recoveryPlayerRef.current = player;
            return player;
          });
        vapi.on("call-start", () => {
          if (startTimeoutRef.current) clearTimeout(startTimeoutRef.current);
          setStatus("live");
        });
        vapi.on("call-end", () => {
          if (startTimeoutRef.current) clearTimeout(startTimeoutRef.current);
          setStatus("idle");
          setSpeaking(false);
          setMuted(false);
          setAudioError("");
          recoveryPlayerRef.current?.remove();
          recoveryPlayerRef.current = null;
        });
        vapi.on("audio", ((player: HTMLAudioElement) => {
          recoveryPlayerRef.current = player;
          setAudioError("");
        }) as never);
        vapi.on("speech-start", () => setSpeaking(true));
        vapi.on("speech-end", () => setSpeaking(false));
        vapi.on("message", ((message: {
          type?: string;
          transcriptType?: string;
          role?: string;
          transcript?: string;
        }) => {
          const text = message.transcript;
          if (message.type === "transcript" && message.transcriptType === "final" && text) {
            const line = { role: message.role ?? "assistant", text };
            linesRef.current = [...linesRef.current, line].slice(-100);
            setLines([...linesRef.current]);
            if (line.role === "user" && !bookedRef.current)
              processTranscript([...linesRef.current], generation.current);
          }
        }) as never);
        vapi.on("error", ((event: { type?: string; error?: { message?: string }; message?: string }) => {
          if (event.type === "audio-start-failed") {
            setAudioError("Your phone blocked Siya's voice. Tap Enable speaker to hear her.");
            return;
          }
          if (startTimeoutRef.current) clearTimeout(startTimeoutRef.current);
          setError(
            event?.error?.message ?? event?.message ?? "The voice call failed. Please try again.",
          );
          setStatus("idle");
        }) as never);
        vapiRef.current = vapi;
      }
      vapiRef.current.setVolume(1);
      setLines([]);
      startTimeoutRef.current = setTimeout(() => {
        setStatus((current) => {
          if (current !== "connecting") return current;
          vapiRef.current?.stop();
          setError("The voice call took too long to connect. Please try again.");
          return "idle";
        });
      }, 20000);
      await vapiRef.current.start(config.assistantId, vapiAssistantOverrides(language));
    } catch (e) {
      if (startTimeoutRef.current) clearTimeout(startTimeoutRef.current);
      recoveryPlayerRef.current?.remove();
      recoveryPlayerRef.current = null;
      setError(e instanceof Error ? e.message : "The voice call couldn't start.");
      setStatus("idle");
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Phone className="h-5 w-5 text-primary" />
          Talk to Siya live
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-sm text-muted-foreground">GlowCare’s voice appointment consultation</p>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-muted-foreground">Call language</span>
          <Select
            value={language}
            disabled={status !== "idle"}
            onValueChange={(value) => {
              const selected = LANGUAGES.find((item) => item.code === value);
              if (selected) setLanguage(selected.code);
            }}
          >
            <SelectTrigger aria-label="Call language" className="w-36">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {LANGUAGES.map((item) => (
                <SelectItem key={item.code} value={item.code}>{item.native}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {status === "idle" ? (
            <Button onClick={start}>
              <Phone className="mr-2 h-4 w-4" />
              Start voice call
            </Button>
          ) : (
            <>
              <Button
                variant="destructive"
                onClick={() => vapiRef.current?.stop()}
                disabled={status === "connecting"}
              >
                <PhoneOff className="mr-2 h-4 w-4" />
                {status === "connecting" ? "Connecting…" : "End call"}
              </Button>
              <Button
                variant="outline"
                disabled={status !== "live"}
                onClick={() => {
                  const next = !muted;
                  vapiRef.current?.setMuted(next);
                  setMuted(next);
                }}
              >
                {muted ? <MicOff className="mr-2 h-4 w-4" /> : <Mic className="mr-2 h-4 w-4" />}
                {muted ? "Unmute" : "Mute"}
              </Button>
              {status === "live" && (
                <Button variant="outline" onClick={async () => {
                  const client = vapiRef.current;
                  if (!client) return;
                  try {
                    recoveryPlayerRef.current = await resumeCallAudio(client, recoveryPlayerRef.current);
                    setAudioError("");
                  } catch (failure) {
                    setAudioError(failure instanceof Error ? failure.message : "Call audio couldn't start.");
                  }
                }}><Volume2 className="mr-2 h-4 w-4" />Enable speaker</Button>
              )}
            </>
          )}
          {status === "live" && (
            <span role="status" className="text-sm text-primary">
              {speaking ? "Siya is speaking…" : "Listening…"}
            </span>
          )}
        </div>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        {audioError && <p role="alert" className="text-sm text-destructive">{audioError}</p>}
        {callBooking.isPending && <p role="status" className="text-sm text-primary">Checking your appointment…</p>}
        {receipt && <p role="status" className="border-t border-border pt-3 text-sm text-primary">{receipt}</p>}
        {lines.length > 0 && (
          <div
            aria-label="Call transcript"
            className="max-h-48 space-y-1 overflow-y-auto rounded-md border border-border p-3 text-sm"
          >
            {lines.map((line, i) => (
              <p key={i}>
                <strong>{line.role === "user" ? "You" : "Siya"}:</strong> {line.text}
              </p>
            ))}
          </div>
        )}
        {lines.some((line) => line.role === "user") && (
          <Button
            variant="outline"
            onClick={() => {
              vapiRef.current?.stop();
              onReview(lines);
            }}
          >
            Review appointment details
          </Button>
        )}
        <p className="text-sm text-muted-foreground">
          Say confirm, हाँ, or हो after Siya reads your appointment details.
        </p>
      </CardContent>
    </Card>
  );
}
