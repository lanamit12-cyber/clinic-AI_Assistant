import { useEffect, useState } from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Volume2 } from "lucide-react";

export const VOICE_REGIONS = [
  { code: "IN", label: "India", locale: "en-IN" },
  { code: "US", label: "United States", locale: "en-US" },
  { code: "GB", label: "United Kingdom", locale: "en-GB" },
  { code: "IE", label: "Ireland", locale: "en-IE" },
  { code: "AU", label: "Australia", locale: "en-AU" },
];
const femaleHint =
  /female|woman|zira|heera|swara|kalpana|samantha|aditi|raveena|neerja|susan|hazel|karen|moira|tessa|aria|jenny|sonia|natasha|veena/i;

export function SiyaVoiceSettings({
  region,
  voice,
  language,
  disabled,
  onChange,
  onPreview,
}: {
  region: string;
  voice: string;
  language: string;
  disabled: boolean;
  onChange: (region: string, voice: string) => void;
  onPreview: () => void;
}) {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  useEffect(() => {
    if (!("speechSynthesis" in window)) return;
    const refresh = () => setVoices(window.speechSynthesis.getVoices());
    refresh();
    window.speechSynthesis.addEventListener("voiceschanged", refresh);
    return () => window.speechSynthesis.removeEventListener("voiceschanged", refresh);
  }, []);
  const locale =
    language === "en"
      ? (VOICE_REGIONS.find((r) => r.code === region)?.locale ?? "en-IN")
      : `${language}-IN`;
  const available = voices.filter(
    (v) => v.lang.replace("_", "-").toLowerCase() === locale.toLowerCase(),
  );
  return (
    <div className="space-y-2 border-t border-border pt-3">
      <div className="grid grid-cols-[1fr_1fr_auto] items-center gap-2">
        <Select
          value={region}
          disabled={disabled}
          onValueChange={(value) => onChange(value, "auto")}
        >
          <SelectTrigger aria-label="Voice country" className="min-w-0">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {VOICE_REGIONS.map((r) => (
              <SelectItem key={r.code} value={r.code}>
                {r.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          value={voice}
          disabled={disabled}
          onValueChange={(value) => onChange(region, value)}
        >
          <SelectTrigger aria-label="Speaker voice" className="min-w-0">
            <SelectValue placeholder="Automatic voice" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="auto">Automatic voice</SelectItem>
            {available.map((v) => (
              <SelectItem key={v.voiceURI} value={v.voiceURI}>
                {v.name}
                {femaleHint.test(v.name) ? " · Female" : ""}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button
          type="button"
          variant="outline"
          size="icon"
          disabled={disabled}
          aria-label="Preview speaker voice"
          title="Preview speaker voice"
          onClick={onPreview}
        >
          <Volume2 className="h-4 w-4" />
        </Button>
      </div>
      {available.length === 0 && (
        <p className="text-xs text-muted-foreground">
          This device has no {locale} speaker voice. Enable this language in your phone’s
          text-to-speech settings, then reopen this page.
        </p>
      )}
    </div>
  );
}
