import { useEffect, useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { Message, MessageContent, MessageResponse } from "@/components/ai-elements/message";
import {
  PromptInput,
  PromptInputTextarea,
  PromptInputFooter,
  PromptInputSubmit,
} from "@/components/ai-elements/prompt-input";
import { Shimmer } from "@/components/ai-elements/shimmer";
import {
  Conversation,
  ConversationContent,
  ConversationScrollButton,
} from "@/components/ai-elements/conversation";
import { VOICE_REGIONS } from "@/components/SiyaVoiceSettings";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Mic, MicOff, Send, Volume2, VolumeX, MessageCircle, Trash2, Phone, PhoneOff } from "lucide-react";
import { assistantChat } from "@/lib/booking.functions";
import { LANGUAGES, languageByCode, type LanguageCode } from "@/lib/clinic-config";
import { enableClinicSpeech as enableDeviceSpeech, getClinicVoiceEngine as getVoiceEngine } from "@/lib/clinic-voice";
import { canRecordChat, startChatRecording } from "@/lib/chat-recorder";
import { transcribeChat } from "@/lib/chat-transcription";
import { RecordingSession } from "@/lib/speech-turn";

type ChatMessage = { role: "user" | "assistant"; content: string; locale?: string };
type PendingBooking = { date: string; slot: string; doctor_id: string; notes: string };

export function VoiceAssistant({
  patientId,
  onBooked,
}: {
  patientId: string;
  onBooked?: () => void;
}) {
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
  const [region, setRegion] = useState("IN");
  const [voice, setVoice] = useState("auto");
  const [speaking, setSpeaking] = useState(false);
  const speakingVersion = useRef(0);
  const mounted = useRef(false);
  const abortRef = useRef<AbortController | null>(null);
  const busyRef = useRef(false);
  const conversationRef = useRef(false);
  const recordingSession = useRef(new RecordingSession());
  const [conversing, setConversing] = useState(false);
  // Audio/recording promises may finish several renders later. Resume with
  // today's handlers, not the language and history captured before playback.
  const resumeMicRef = useRef<() => Promise<void>>(async () => {});
  const sendRef = useRef<(text: string) => void>(() => {});
  const callChat = useServerFn(assistantChat);
  const storageKey = `glowcare.siya.chat.v1.${patientId}`;

  useEffect(() => {
    mounted.current = true;
    setCanListen(canRecordChat());
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) ?? "null");
      if (
        saved &&
        LANGUAGES.some((l) => l.code === saved.language) &&
        Array.isArray(saved.messages)
      ) {
        const valid = saved.messages.filter(
          (message: ChatMessage) =>
            message &&
            (message.role === "user" || message.role === "assistant") &&
            typeof message.content === "string",
        );
        setLanguage(saved.language);
        setMessages(valid);
        if (VOICE_REGIONS.some((r) => r.code === saved.region)) setRegion(saved.region);
        if (typeof saved.voice === "string") setVoice(saved.voice);
        const pending = saved.pendingBooking;
        if (
          pending &&
          typeof pending.date === "string" &&
          typeof pending.slot === "string" &&
          typeof pending.doctor_id === "string" &&
          typeof pending.notes === "string"
        )
          setPendingBooking(pending);
      }
    } catch {
      setStorageError("This conversation couldn't be restored on this device.");
    }
    setReady(true);
    return () => {
      mounted.current = false;
      conversationRef.current = false;
      recordingSession.current.cancel();
      abortRef.current?.abort();
      stopListenRef.current();
      getVoiceEngine().stopSpeaking();
    };
  }, [storageKey]);

  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(
        storageKey,
        JSON.stringify({ language, messages, pendingBooking, region, voice }),
      );
      setStorageError("");
    } catch {
      setStorageError(
        "Device storage is unavailable. This conversation won't survive closing this page.",
      );
    }
  }, [ready, storageKey, language, messages, pendingBooking, region, voice]);

  const locale =
    language && language !== "en"
      ? languageByCode(language).locale
      : (VOICE_REGIONS.find((r) => r.code === region)?.locale ?? "en-IN");

  function scrollDown() {
    requestAnimationFrame(() => scrollRef.current?.scrollTo({ top: 999999 }));
  }

  async function say(text: string, force = false, nextLocale = locale) {
    if (!speakingOn && !force) return;
    setMicError(null);
    const version = ++speakingVersion.current;
    setSpeaking(true);
    try {
      await getVoiceEngine().speak(
        text.replace(/Booking ID:.*$/i, ""),
        nextLocale,
        voice === "auto" ? undefined : voice,
      );
    } catch (error) {
      conversationRef.current = false;
      setConversing(false);
      if (mounted.current)
        setMicError(error instanceof Error ? error.message : "Speaker playback failed.");
    } finally {
      if (mounted.current && version === speakingVersion.current) setSpeaking(false);
    }
    if (mounted.current && version === speakingVersion.current && conversationRef.current) {
      void resumeMicRef.current();
    }
  }

  function endConversation() {
    conversationRef.current = false;
    recordingSession.current.cancel();
    setConversing(false);
    speakingVersion.current += 1;
    stopListenRef.current();
    abortRef.current?.abort();
    getVoiceEngine().stopSpeaking();
    setSpeaking(false);
    setListening(false);
    setPreparing(false);
    setTranscribing(false);
  }

  function startConversation() {
    enableDeviceSpeech();
    setSpeakingOn(true);
    conversationRef.current = true;
    setConversing(true);
    const latest = [...messages].reverse().find((message) => message.role === "assistant");
    const selected = language ?? "en";
    if (!language) chooseLanguage(selected);
    else void say(latest?.content ?? languageByCode(selected).greeting, true, latest?.locale ?? locale);
  }

  const chat = useMutation({
    mutationFn: (next: ChatMessage[]) =>
      callChat({
        data: {
          messages: next,
          deviceOnly: true,
          ...(language ? { language } : {}),
          ...(pendingBooking ? { pendingBooking } : {}),
        },
      }),
    onSuccess: (result) => {
      busyRef.current = false;
      if (!mounted.current) return;
      setPendingBooking(result.pendingBooking ?? null);
      setMessages((prev) => [...prev, { role: "assistant", content: result.reply, locale }]);
      scrollDown();
      void say(result.reply);
      if (result.booked) onBooked?.();
    },
    onError: (error) => {
      busyRef.current = false;
      if (!mounted.current) return;
      conversationRef.current = false;
      setConversing(false);
      const reply = error instanceof Error ? error.message : "Sorry, I couldn't reach the clinic system. Please use the form.";
      void say(reply);
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          locale,
          content:
            error instanceof Error
              ? error.message
              : "Sorry, I couldn't reach the clinic system. Please use the form.",
        },
      ]);
    },
  });

  function chooseLanguage(code: LanguageCode) {
    if (busyRef.current || listening || transcribing || preparing) return;
    const lang = languageByCode(code);
    const nextLocale = code === "en"
      ? (VOICE_REGIONS.find((r) => r.code === region)?.locale ?? "en-IN")
      : lang.locale;
    if (code === language) return;
    enableDeviceSpeech();
    const reply = messages.length
      ? code === "hi" ? "अब मैं हिंदी में बात करूँगी।" : code === "mr" ? "आता मी मराठीत बोलेन." : "I'll continue in English."
      : lang.greeting;
    setLanguage(code);
    setVoice("auto");
    setMessages((previous) => [...previous, { role: "assistant", content: reply, locale: nextLocale }]);
    void say(reply, conversationRef.current, nextLocale);
  }

  function send(text: string, unlockAudio = false) {
    const clean = text.trim();
    if (!clean || busyRef.current || !mounted.current) return;
    speakingVersion.current += 1;
    setSpeaking(false);
    getVoiceEngine().stopSpeaking();
    if (unlockAudio && speakingOn) enableDeviceSpeech();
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
    speakingVersion.current += 1;
    setSpeaking(false);
    getVoiceEngine().stopSpeaking();
    const automatic = conversationRef.current;
    const recording = recordingSession.current.begin();
    const cancelled = () => !mounted.current || !recordingSession.current.isCurrent(recording) ||
      (automatic && !conversationRef.current);
    if (!automatic && speakingOn) enableDeviceSpeech();
    setPreparing(true);
    try {
      const { finished, stop } = await startChatRecording(automatic);
      if (cancelled()) {
        stop();
        await finished.catch(() => {});
        return;
      }
      stopListenRef.current = stop;
      setPreparing(false);
      setListening(true);
      const file = await finished;
      if (cancelled()) return;
      setListening(false);
      setTranscribing(true);
      const controller = new AbortController();
      abortRef.current = controller;
      const heard = await transcribeChat(file, language ?? "en", controller.signal);
      if (cancelled()) return;
      if (heard.trim()) sendRef.current(heard);
      else {
        conversationRef.current = false;
        setConversing(false);
        setMicError("No speech was detected. Record again in your selected language, or type your message.");
      }
    } catch (error) {
      if (cancelled()) return;
      conversationRef.current = false;
      setConversing(false);
      if (mounted.current)
        setMicError(error instanceof Error ? error.message : "Microphone unavailable.");
    } finally {
      if (recordingSession.current.isCurrent(recording)) {
        stopListenRef.current = () => {};
        abortRef.current = null;
      }
      if (mounted.current && recordingSession.current.isCurrent(recording)) {
        setListening(false);
        setPreparing(false);
        setTranscribing(false);
      }
    }
  }

  resumeMicRef.current = toggleMic;
  sendRef.current = send;

  return (
    <Card className="flex h-[720px] flex-col">
      <CardHeader className="flex-row items-center justify-between space-y-0">
        <CardTitle className="flex items-center gap-2">
          <MessageCircle className="h-5 w-5 text-primary" />
          Siya · Voice Chat Bot
        </CardTitle>
        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Clear conversation"
            title="Clear conversation"
            disabled={!ready || chat.isPending || listening || preparing || transcribing}
            onClick={() => {
              endConversation();
              speakingVersion.current += 1;
              setSpeaking(false);
              setMessages([]);
              setPendingBooking(null);
              setLanguage(null);
              setMicError(null);
              getVoiceEngine().stopSpeaking();
            }}
          >
            <Trash2 className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label={speakingOn ? "Turn voice off" : "Turn voice on"}
            title={speakingOn ? "Turn voice off" : "Turn voice on"}
            onClick={() => {
              endConversation();
              speakingVersion.current += 1;
              setSpeaking(false);
              getVoiceEngine().stopSpeaking();
              setSpeakingOn((v) => !v);
            }}
          >
            {speakingOn ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
          </Button>
        </div>
      </CardHeader>

      <CardContent className="flex flex-1 flex-col gap-3 overflow-hidden">
        {ready && (
          <Button type="button" variant={conversing ? "destructive" : "default"}
            disabled={!conversing && (!canListen || chat.isPending || listening || preparing || transcribing || speaking)}
            onClick={conversing ? endConversation : startConversation}>
            {conversing ? <PhoneOff className="mr-2 h-4 w-4" /> : <Phone className="mr-2 h-4 w-4" />}
            {conversing ? "End conversation" : "Start conversation"}
          </Button>
        )}
        {!ready ? (
          <p role="status" className="text-sm text-muted-foreground">
            Opening conversation…
          </p>
        ) : !language ? (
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
            <Conversation
              aria-label="Siya conversation"
              aria-live="polite"
              className="min-h-0 flex-1"
            >
              <ConversationContent className="gap-3 p-1">
                {messages.map((m, i) => (
                  <Message key={i} from={m.role} className="max-w-[90%]">
                    <MessageContent className="break-words group-[.is-user]:bg-primary group-[.is-user]:text-primary-foreground">
                      {m.role === "assistant" ? (
                        <>
                          <MessageResponse>{m.content}</MessageResponse>
                          <Button type="button" variant="ghost" size="icon" aria-label="Play reply" title="Play reply" disabled={conversing || listening || preparing || transcribing} onClick={() => { enableDeviceSpeech(); void say(m.content, true, m.locale ?? locale); }}>
                            <Volume2 className="h-4 w-4" />
                          </Button>
                        </>
                      ) : (
                        m.content
                      )}
                    </MessageContent>
                  </Message>
                ))}
                {chat.isPending && <Shimmer>Siya is responding…</Shimmer>}
                {listening && (
                  <div className="ml-auto rounded-lg bg-primary/10 px-3 py-2 text-sm text-primary">
                    {conversing ? "Listening…" : "Recording…"}
                  </div>
                )}
                {(preparing || transcribing) && (
                  <p role="status" className="text-sm text-muted-foreground">
                    {preparing ? "Opening microphone…" : "Transcribing…"}
                  </p>
                )}
                {speaking && (
                  <p role="status" className="text-xs text-primary">
                    Siya is speaking…
                  </p>
                )}
              </ConversationContent>
              <ConversationScrollButton aria-label="Scroll to latest message" />
            </Conversation>

            {micError && (
              <p role="alert" className="text-xs text-destructive">
                {micError}
              </p>
            )}

            {speaking && (
              <Button type="button" variant="outline" size="sm" onClick={() => {
                endConversation();
              }}><VolumeX className="mr-2 h-4 w-4" />Stop speaking</Button>
            )}

            {pendingBooking && (
              <div className="flex items-center gap-2 border-t border-border pt-3">
                <Button
                  type="button"
                  onClick={() => send("Yes", true)}
                  disabled={chat.isPending || listening || preparing || transcribing}
                >
                  Confirm appointment
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setPendingBooking(null);
                    setInput("Change the time to ");
                  }}
                  disabled={chat.isPending || listening || preparing || transcribing}
                >
                  Choose another time
                </Button>
              </div>
            )}

            <PromptInput onSubmit={({ text }) => send(text, true)}>
              <PromptInputTextarea
                value={input}
                aria-label="Message Siya"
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
                  disabled={conversing || !canListen || chat.isPending || preparing || transcribing}
                  aria-label={listening ? "Stop recording message" : "Record chat message"}
                  title={listening ? "Stop recording message" : "Record chat message"}
                >
                  {canListen ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
                </Button>
                <PromptInputSubmit
                  status={chat.isPending ? "submitted" : "ready"}
                  disabled={
                    !input.trim() || chat.isPending || listening || preparing || transcribing
                  }
                  aria-label="Send message"
                  title="Send message"
                >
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
            <p className="border-t border-border pt-3 text-xs text-muted-foreground">Siya · Female voice · Powered by ElevenLabs</p>
          </>
        )}
        {storageError && (
          <p role="alert" className="text-xs text-destructive">
            {storageError}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
