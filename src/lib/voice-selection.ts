type DeviceVoice = { name: string; lang: string; voiceURI: string };
const femaleHint = /female|woman|zira|heera|swara|kalpana|samantha|aditi|raveena|neerja|susan|hazel|karen|moira|tessa|aria|jenny|sonia|natasha|veena/i;

export function selectSpeakerVoice<T extends DeviceVoice>(voices: T[], locale: string, voiceURI?: string): T | undefined {
  const normalize = (value: string) => value.replace(/_/g, "-").toLowerCase();
  const exact = voices.filter((voice) => normalize(voice.lang) === normalize(locale));
  const language = voices.filter((voice) => normalize(voice.lang).split("-")[0] === normalize(locale).split("-")[0]);
  return voices.find((voice) => voice.voiceURI === voiceURI) ??
    exact.find((voice) => femaleHint.test(voice.name)) ?? exact[0] ??
    language.find((voice) => femaleHint.test(voice.name)) ?? language[0] ?? voices[0];
}