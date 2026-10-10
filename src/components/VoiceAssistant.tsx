import { useEffect, useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { Message, MessageContent, MessageResponse } from "@/components/ai-elements/message";
import { PromptInput, PromptInputTextarea, PromptInputFooter, PromptInputSubmit } from "@/components/ai-elements/prompt-input";
import { Shimmer } from "@/components/ai-elements/shimmer";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Mic, MicOff, Send, Volume2, VolumeX, MessageCircle, Trash2 } from "lucide-react";
import { assistantChat } from "@/lib/booking.functions";
import { LANGUAGES, languageByCode, type LanguageCode } from "@/lib/clinic-config";
import { getVoiceEngine } from "@/lib/voice";
import { canRecordChat, startChatRecording } from "@/lib/chat-recorder";
import { transcribeChat } from "@/lib/chat-transcription";

type ChatMessage = { role: "user" | "assistant"; content: string };
type PendingBooking = { date: string; slot: string; doctor_id: string; notes: string };

export function VoiceAssistant({ patientId, onBooked }: { patientId: string; onBooked?: () => void }) {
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
  const [ready, setReady] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [storageError, setStorageError] = useState("");
  const mounted = useRef(false);
  const abortRef = useRef<AbortController | null>(null);
  const busyRef = useRef(false);
  const callChat = useServerFn(assistantChat);
  const storageKey = `glowcare.siya.chat.v1.${patientId}`;

  useEffect(() => {
    mounted.current = true;
    setCanListen(canRecordChat());
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) ?? "null");
      if (saved && LANGUAGES.some((l) => l.code === saved.language) && Array.isArray(saved.messages)) {
        const valid = saved.messages.filter((message: ChatMessage) => message && (message.role === "user" || message.role === "assistant") && typeof message.content === "string");
        setLanguage(saved.language);
        setMessages(valid);
      }
    } catch { setStorageError("This conversation couldn't be restored on this device."); }
    setReady(true);
    return () => {
      mounted.current = false;
      abortRef.current?.abort();
      stopListenRef.current();
      getVoiceEngine().stopSpeaking();
    };
  }, [storageKey]);

  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(storageKey, JSON.stringify({ language, messages }));
      setStorageError("");
    } catch { setStorageError("Device storage is unavailable. This conversation won't survive closing this page."); }
  }, [ready, storageKey, language, messages]);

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
      callChat({ data: { messages: next, deviceOnly: true, ...(language ? { language } : {}), ...(pendingBooking ? { pendingBooking } : {}) } }),
    onSuccess: (result) => {
      busyRef.current = false;
      if (!mounted.current) return;
      setPendingBooking(result.pendingBooking ?? null);
      setMessages((prev) => [...prev, { role: "assistant", content: result.reply }]);
      scrollDown();
      void say(result.reply);
      if (result.booked) onBooked?.();
    },
    onError: (error) => {
      busyRef.current = false;
      if (!mounted.current) return;
      setMessages((prev) => [...prev, { role: "assistant", content: error instanceof Error ? error.message : "Sorry, I couldn't reach the clinic system. Please use the form." }]);
    },
  });

  function chooseLanguage(code: LanguageCode) {
    if (busyRef.current || listening || transcribing || preparing) return;
    const lang = languageByCode(code);
    setLanguage(code);
    setPendingBooking(null);
    setMessages((previous) => previous.length ? previous : [{ role: "assistant", content: lang.greeting }]);
    if (speakingOn) void getVoiceEngine().speak(lang.greeting, lang.locale);
  }

  function send(text: string) {
    const clean = text.trim();
    if (!clean || busyRef.current || !mounted.current) return;
    busyRef.current = true;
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
    setPreparing(true);
    try {
      const { finished, stop } = await startChatRecording();
      if (!mounted.current) { stop(); await finished.catch(() => {}); return; }
      stopListenRef.current = stop;
      setPreparing(false);
      setListening(true);
      const file = await finished;
      if (!mounted.current) return;
      setListening(false);
      setTranscribing(true);
      const controller = new AbortController();
      abortRef.current = controller;
      const heard = await transcribeChat(file, language ?? "en", controller.signal);
      if (heard) send(heard);
    } catch (error) {
      if (mounted.current) setMicError(error instanceof Error ? error.message : "Microphone unavailable.");
    } finally {
      stopListenRef.current = () => {};
      abortRef.current = null;
      if (mounted.current) { setListening(false); setPreparing(false); setTranscribing(false); }
    }
  }

  return (
    <Card className="flex h-[620px] flex-col">
      <CardHeader className="flex-row items-center justify-between space-y-0">
        <CardTitle className="flex items-center gap-2">
          <MessageCircle className="h-5 w-5 text-primary" />
           Siya · Voice Chat Bot
        </CardTitle>
        <div className="flex items-center gap-1">
        <Button type="button" variant="ghost" size="icon" aria-label="Clear conversation" title="Clear conversation"
          disabled={!ready || chat.isPending || listening || preparing || transcribing}
          onClick={() => { setMessages([]); setPendingBooking(null); setLanguage(null); setMicError(null); getVoiceEngine().stopSpeaking(); }}>
          <Trash2 className="h-4 w-4" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          aria-label={speakingOn ? "Turn voice off" : "Turn voice on"}
          title={speakingOn ? "Turn voice off" : "Turn voice on"}
          onClick={() => {
            getVoiceEngine().stopSpeaking();
            setSpeakingOn((v) => !v);
          }}
        >
          {speakingOn ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
        </Button>
        </div>
      </CardHeader>

      <CardContent className="flex flex-1 flex-col gap-3 overflow-hidden">
        {!ready ? <p role="status" className="text-sm text-muted-foreground">Opening conversation…</p> : !language ? (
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
            <div ref={scrollRef} role="log" aria-label="Siya conversation" aria-live="polite" className="flex-1 space-y-3 overflow-y-auto pr-1">
              {messages.map((m, i) => (
                <Message key={i} from={m.role} className="max-w-[90%]">
                  <MessageContent className="break-words group-[.is-user]:bg-primary group-[.is-user]:text-primary-foreground">
                    {m.role === "assistant" ? <MessageResponse>{m.content}</MessageResponse> : m.content}
                  </MessageContent>
                </Message>
              ))}
              {chat.isPending && (
                <Shimmer>Siya is responding…</Shimmer>
              )}
              {listening && (
                <div className="ml-auto rounded-lg bg-primary/10 px-3 py-2 text-sm text-primary">
                  Recording…
                </div>
              )}
              {(preparing || transcribing) && <p role="status" className="text-sm text-muted-foreground">{preparing ? "Opening microphone…" : "Transcribing…"}</p>}
            </div>

            {micError && <p role="alert" className="text-xs text-destructive">{micError}</p>}

            {pendingBooking && (
              <div className="flex items-center gap-2 border-t border-border pt-3">
                <Button type="button" onClick={() => send("Yes")} disabled={chat.isPending || listening || preparing || transcribing}>Confirm appointment</Button>
                <Button type="button" variant="outline" onClick={() => setPendingBooking(null)} disabled={chat.isPending || listening || preparing || transcribing}>Choose another time</Button>
              </div>
            )}

            <PromptInput onSubmit={({ text }) => send(text)}>
              <PromptInputTextarea
                value={input} aria-label="Message Siya"
                disabled={chat.isPending || listening || preparing || transcribing}
                placeholder={canListen ? "Tap the mic or type…" : "Type your message…"}
                onChange={(e) => setInput(e.target.value)}
              />
              <PromptInputFooter className="justify-between">
              <Button
                type="button"
                size="icon"
                variant={listening ? "default" : "outline"}
                onClick={toggleMic}
                disabled={!canListen || chat.isPending || preparing || transcribing}
                aria-label={listening ? "Stop recording message" : "Record chat message"}
                title={listening ? "Stop recording message" : "Record chat message"}
              >
                {canListen ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
              </Button>
              <PromptInputSubmit status={chat.isPending ? "submitted" : "ready"} disabled={!input.trim() || chat.isPending || listening || preparing || transcribing} aria-label="Send message" title="Send message">
                <Send className="h-4 w-4" />
              </PromptInputSubmit>
              </PromptInputFooter>
            </PromptInput>
            <div className="flex justify-center gap-2">
              {LANGUAGES.map((l) => (
                <Button
                  key={l.code}
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={chat.isPending || listening || preparing || transcribing}
                  onClick={() => chooseLanguage(l.code)}
                  className={
                    l.code === language
                      ? "text-xs font-medium text-primary"
                      : "text-xs text-muted-foreground hover:text-foreground"
                  }
                >
                  {l.native}
                </Button>
              ))}
            </div>
          </>
        )}
        {storageError && <p role="alert" className="text-xs text-destructive">{storageError}</p>}
      </CardContent>
    </Card>
  );
}
