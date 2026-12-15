import { SpeechTurn } from "./speech-turn";

/** Complete PCM WAV clips avoid fragmented mobile audio uploads. */
function encodeWav(chunks: Float32Array[], sampleRate: number) {
  const length = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
  const buffer = new ArrayBuffer(44 + length * 2);
  const view = new DataView(buffer);
  const tag = (offset: number, text: string) =>
    [...text].forEach((c, i) => view.setUint8(offset + i, c.charCodeAt(0)));
  tag(0, "RIFF");
  view.setUint32(4, 36 + length * 2, true);
  tag(8, "WAVE");
  tag(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  tag(36, "data");
  view.setUint32(40, length * 2, true);
  let offset = 44;
  for (const chunk of chunks)
    for (const value of chunk) {
      const sample = Math.max(-1, Math.min(1, value));
      view.setInt16(offset, sample * (sample < 0 ? 32768 : 32767), true);
      offset += 2;
    }
  return new File([buffer], "siya-message.wav", { type: "audio/wav" });
}

export function canRecordChat() {
  return (
    typeof window !== "undefined" &&
    !!navigator.mediaDevices?.getUserMedia &&
    typeof AudioContext !== "undefined"
  );
}

export async function startChatRecording(autoStop = false) {
  if (!canRecordChat()) throw new Error("Voice input isn't available here. Please type instead.");
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true }).catch(() => {
    throw new Error("Microphone access was blocked. Please allow the microphone and try again.");
  });
  let context: AudioContext | undefined;
  try {
    context = new AudioContext();
    await context.resume();
    const audioContext = context;
    const source = audioContext.createMediaStreamSource(stream);
    const node = audioContext.createScriptProcessor(4096, 1, 1);
    const chunks: Float32Array[] = [];
    const turn = new SpeechTurn(performance.now());
    node.onaudioprocess = (event) => {
      const samples = new Float32Array(event.inputBuffer.getChannelData(0));
      chunks.push(samples);
      if (autoStop) {
        const result = turn.update(samples, performance.now());
        if (result === "empty") {
          rejectFile(new Error("I didn't hear you. Tap Start conversation to try again."));
          stop();
        } else if (result === "complete") stop();
      }
    };
    source.connect(node);
    node.connect(audioContext.destination);
    let stopped = false;
    let resolveFile: (file: File) => void = () => {};
    let rejectFile: (error: unknown) => void = () => {};
    const finished = new Promise<File>((resolve, reject) => {
      resolveFile = resolve;
      rejectFile = reject;
    });
    const stop = () => {
      if (stopped) return;
      stopped = true;
      clearTimeout(timer);
      stream.getTracks().forEach((track) => track.stop());
      node.disconnect();
      source.disconnect();
      node.onaudioprocess = null;
      const file = encodeWav(chunks, audioContext.sampleRate);
      void audioContext.close().catch(() => {});
      if (file.size < 2048) rejectFile(new Error("No audio was recorded. Please try again."));
      else if (file.size > 8 * 1024 * 1024)
        rejectFile(new Error("Recording is too long. Please try a shorter message."));
      else resolveFile(file);
    };
    const timer = setTimeout(stop, 60000);
    return { finished, stop };
  } catch (error) {
    stream.getTracks().forEach((track) => track.stop());
    await context?.close();
    throw error;
  }
}
