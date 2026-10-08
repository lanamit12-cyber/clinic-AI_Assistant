import { useState } from "react";
import { Volume2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

export function AppointmentVoiceNote({ path }: { path?: string | null }) {
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  if (!path) return null;
  async function open() {
    if (!path) return;
    setLoading(true);
    setError("");
    try {
      const result = await supabase.storage.from("appointment-voice-notes").createSignedUrl(path, 600);
      if (result.error) throw result.error;
      setUrl(result.data.signedUrl);
    } catch {
      setError("Couldn't open this voice note. Please try again.");
    } finally { setLoading(false); }
  }
  return <div className="mt-2 max-w-full">
    {!url ? <Button type="button" size="sm" variant="outline" disabled={loading} onClick={open}><Volume2 className="mr-2 h-4 w-4" />{loading ? "Opening…" : "Play voice note"}</Button> :
      <audio controls preload="metadata" src={url} aria-label="Appointment voice note" className="h-10 w-full max-w-72" onError={() => { setUrl(""); setError("Voice note couldn't play. Please reopen it."); }} />}
    {error && <p role="alert" className="mt-1 text-xs text-destructive">{error}</p>}
  </div>;
}