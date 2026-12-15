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