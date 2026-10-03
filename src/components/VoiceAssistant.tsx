import { useEffect, useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Mic, MicOff, Send, Volume2, VolumeX, MessageCircle } from "lucide-react";
import { assistantChat } from "@/lib/booking.functions";
import { LANGUAGES, languageByCode, type LanguageCode } from "@/lib/clinic-config";
import { getVoiceEngine, isListeningSupported, listenOnce } from "@/lib/voice";

type ChatMessage = { role: "user" | "assistant"; content: string };
type PendingBooking = { date: string; slot: string; doctor_id: string; notes: string };

export function VoiceAssistant({ onBooked }: { onBooked?: () => void }) {
  const [language, setLanguage] = useState<LanguageCode | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [pendingBooking, setPendingBooking] = useState<PendingBooking | null>(null);
  const [input, setInput] = useState("");
  const [listening, setListening] = useState(false);
  const [speakingOn, setSpeakingOn] = useState(true);
  const [micError, setMicError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const stopListenRef = useRef<() => void>(() => {});
  const [canListen, setCanListen] = useState(false);

  useEffect(() => {
    setCanListen(isListeningSupported());
    return () => {
      stopListenRef.current();
      getVoiceEngine().stopSpeaking();
    };
  }, []);

  const locale = language ? languageByCode(language).locale : "en-IN";

  function scrollDown() {
    requestAnimationFrame(() => scrollRef.current?.scrollTo({ top: 999999 }));
  }

  async function say(text: string) {
    if (!speakingOn) return;
    try {
      await getVoiceEngine().speak(text, locale);
    } catch {
      /* speaking is optional — the text is on screen anyway */
    }
  }

  const chat = useMutation({
    mutationFn: (next: ChatMessage[]) =>
      assistantChat({ data: { messages: next, ...(language ? { language } : {}), ...(pendingBooking ? { pendingBooking } : {}) } }),
    onSuccess: (result) => {
      setPendingBooking(result.pendingBooking ?? null);
      setMessages((prev) => [...prev, { role: "assistant", content: result.reply }]);
      scrollDown();
      void say(result.reply);
      if (result.booked) onBooked?.();
    },
    onError: (error) =>
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: error instanceof Error ? error.message : "Sorry, I couldn't reach the clinic system. Please use the form." },
      ]),
  });

  function chooseLanguage(code: LanguageCode) {
    const lang = languageByCode(code);
    setLanguage(code);
    setPendingBooking(null);
    setMessages([{ role: "assistant", content: lang.greeting }]);
    if (speakingOn) void getVoiceEngine().speak(lang.greeting, lang.locale);
  }

  function send(text: string) {
    const clean = text.trim();
    if (!clean || chat.isPending) return;
    const next: ChatMessage[] = [...messages, { role: "user", content: clean }];
    setMessages(next);
    setInput("");
    scrollDown();
    chat.mutate(next);
  }

  async function toggleMic() {
    if (listening) {
      stopListenRef.current();
      setListening(false);
      return;
    }
    setMicError(null);
    getVoiceEngine().stopSpeaking();
    setListening(true);
    try {
      const { promise, stop } = listenOnce(locale);
      stopListenRef.current = stop;
      const heard = await promise;
      if (heard) send(heard);
    } catch (error) {
      setMicError(error instanceof Error ? error.message : "Microphone unavailable.");
    } finally {
      stopListenRef.current = () => {};
      setListening(false);
    }
  }

  return (
    <Card className="flex h-[620px] flex-col">
      <CardHeader className="flex-row items-center justify-between space-y-0">
        <CardTitle className="flex items-center gap-2">
          <MessageCircle className="h-5 w-5 text-primary" />
           Siya · Voice Chat Bot
        </CardTitle>
        <Button
          variant="ghost"
          size="icon"
          aria-label={speakingOn ? "Turn voice off" : "Turn voice on"}
          onClick={() => {
            getVoiceEngine().stopSpeaking();
            setSpeakingOn((v) => !v);
          }}
        >
          {speakingOn ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
        </Button>
      </CardHeader>

      <CardContent className="flex flex-1 flex-col gap-3 overflow-hidden">
        {!language ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
            <p className="text-sm text-muted-foreground">
              Choose your language / भाषा निवडा / भाषा चुनें
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              {LANGUAGES.map((l) => (
                <Button key={l.code} variant="outline" onClick={() => chooseLanguage(l.code)}>
                  {l.native}
                </Button>
              ))}
            </div>
          </div>
        ) : (
          <>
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
                <div className="mr-auto rounded-lg bg-muted px-3 py-2 text-sm text-muted-foreground">
                  Typing…
                </div>
              )}
              {listening && (
                <div className="ml-auto rounded-lg bg-primary/10 px-3 py-2 text-sm text-primary">
                  Listening…
                </div>
              )}
            </div>

            {micError && <p className="text-xs text-destructive">{micError}</p>}

            {pendingBooking && (
              <div className="flex items-center gap-2 border-t border-border pt-3">
                <Button type="button" onClick={() => send("Yes")} disabled={chat.isPending}>Confirm appointment</Button>
                <Button type="button" variant="outline" onClick={() => setPendingBooking(null)} disabled={chat.isPending}>Choose another time</Button>
              </div>
            )}

            <div className="flex items-center gap-2">
              <Button
                type="button"
                size="icon"
                variant={listening ? "default" : "outline"}
                onClick={toggleMic}
                disabled={!canListen || chat.isPending}
                aria-label={listening ? "Stop listening" : "Speak"}
              >
                {canListen ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
              </Button>
              <Input
                value={input}
                placeholder={canListen ? "Tap the mic or type…" : "Type your message…"}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") send(input);
                }}
              />
              <Button size="icon" onClick={() => send(input)} disabled={chat.isPending} aria-label="Send message">
                <Send className="h-4 w-4" />
              </Button>
            </div>
            <div className="flex justify-center gap-2">
              {LANGUAGES.map((l) => (
                <button
                  key={l.code}
                  type="button"
                  onClick={() => chooseLanguage(l.code)}
                  className={
                    l.code === language
                      ? "text-xs font-medium text-primary"
                      : "text-xs text-muted-foreground hover:text-foreground"
                  }
                >
                  {l.native}
                </button>
              ))}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
