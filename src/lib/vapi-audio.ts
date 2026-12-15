export type CallAudioClient = {
  getAudioPlayer: () => HTMLAudioElement | null;
  setVolume: (volume: number) => void;
  getDailyCallObject: () => {
    participants: () => Record<string, {
      local?: boolean;
      tracks?: { audio?: { persistentTrack?: MediaStreamTrack | null; track?: MediaStreamTrack | null } };
    }>;
    sendAppMessage: (message: string) => void;
  } | null;
};

// A short, valid silent WAV. Playing it in the original tap preserves mobile
// audio activation while the call configuration and SDK load asynchronously.
const SILENT_WAV = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA=";

export function primeCallAudio(previous: HTMLAudioElement | null) {
  const player = previous ?? document.createElement("audio");
  if (!previous) document.body.appendChild(player);
  player.autoplay = true;
  player.muted = false;
  player.volume = 1;
  player.src = SILENT_WAV;
  return { player, started: player.play() };
}

/** Reuse the tap-unlocked element when the SDK receives Siya's remote track. */
export async function playRemoteCallTrack(
  previous: HTMLAudioElement | null,
  track: MediaStreamTrack,
  participantId: string,
  volume: number | null,
) {
  const player = previous ?? document.createElement("audio");
  if (!previous) document.body.appendChild(player);
  player.dataset["participantId"] = participantId;
  player.autoplay = true;
  player.muted = false;
  if (volume !== null) player.volume = volume;
  player.srcObject = new MediaStream([track]);
  await player.play();
  return player;
}

/** Retry a remote voice track inside a tap when mobile autoplay was blocked. */
export async function resumeCallAudio(client: CallAudioClient, previous: HTMLAudioElement | null) {
  client.setVolume(1);
  const sdkPlayer = client.getAudioPlayer();
  if (sdkPlayer && previous && sdkPlayer !== previous) previous.remove();
  let player = sdkPlayer ?? previous;
  const call = client.getDailyCallObject();
  if (!player) {
    const remote = Object.values(call?.participants() ?? {}).find((participant) =>
      !participant.local && (participant.tracks?.audio?.persistentTrack ?? participant.tracks?.audio?.track),
    );
    const track = remote?.tracks?.audio?.persistentTrack ?? remote?.tracks?.audio?.track;
    if (!track) throw new Error("Siya's audio hasn't arrived yet. Wait a moment, then tap Enable speaker again.");
    player = document.createElement("audio");
    player.srcObject = new MediaStream([track]);
    player.autoplay = true;
    document.body.appendChild(player);
  } else if (player.isConnected === false) {
    document.body.appendChild(player);
  }
  player.muted = false;
  player.volume = 1;
  try {
    await player.play();
    call?.sendAppMessage("playable");
    return player;
  } catch {
    if (player !== sdkPlayer && player !== previous) player.remove();
    throw new Error("Your phone blocked call audio. Check media volume and tap Enable speaker again.");
  }
}
