export const MAX_VOICE_BYTES = 8 * 1024 * 1024;

export type VoiceRecording = { blob: Blob; duration: number };

/** Record a complete audio file; never send audio to AI to save a voice note. */
export async function startVoiceRecording() {
  if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
    throw new Error("Recording isn't supported here. Please type your visit reason instead.");
  }
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true }).catch(() => {
    throw new Error("Microphone access was blocked. Please allow the microphone and try again.");
  });
  const mimeType = ["audio/webm;codecs=opus", "audio/mp4", "audio/webm", "audio/ogg"].find((type) => MediaRecorder.isTypeSupported(type));
  let recorder: MediaRecorder;
  try {
    recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
  } catch (error) {
    stream.getTracks().forEach((track) => track.stop());
    throw error;
  }
  const chunks: Blob[] = [];
  let size = 0;
  let tooLarge = false;
  const started = Date.now();
  let timer: ReturnType<typeof setTimeout>;
  const finished = new Promise<VoiceRecording>((resolve, reject) => {
    recorder.ondataavailable = (event) => {
      if (!event.data.size) return;
      chunks.push(event.data);
      size += event.data.size;
      if (size > MAX_VOICE_BYTES) {
        tooLarge = true;
        if (recorder.state !== "inactive") recorder.stop();
      }
    };
    const release = () => {
      clearTimeout(timer);
      stream.getTracks().forEach((track) => track.stop());
    };
    recorder.onerror = () => { release(); reject(new Error("Recording failed. Please try again.")); };
    recorder.onstop = () => {
      release();
      const blob = new Blob(chunks, { type: recorder.mimeType || mimeType || "audio/webm" });
      if (tooLarge) reject(new Error("Voice note is too large. Please record a shorter note."));
      else if (!blob.size) reject(new Error("No audio was recorded. Please try again."));
      else resolve({ blob, duration: Math.round((Date.now() - started) / 1000) });
    };
  });
  try { recorder.start(1000); } catch (error) {
    stream.getTracks().forEach((track) => track.stop());
    throw error;
  }
  const stop = () => { if (recorder.state !== "inactive") recorder.stop(); };
  timer = setTimeout(stop, 60000);
  return { finished, stop };
}

export async function serializeVoiceNote(blob: Blob) {
  if (blob.size > MAX_VOICE_BYTES) throw new Error("Voice note is too large.");
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return { audio: btoa(binary), mimeType: blob.type.split(";")[0] || "audio/webm" };
}