import { afterEach, expect, test } from "bun:test";
import { playRemoteCallTrack, primeCallAudio, resumeCallAudio, type CallAudioClient } from "../src/lib/vapi-audio";

afterEach(() => {
  Reflect.deleteProperty(globalThis, "document");
  Reflect.deleteProperty(globalThis, "MediaStream");
});

test("the initial tap primes one player and the remote track reuses it", async () => {
  let appended = 0;
  let plays = 0;
  const player = {
    dataset: {},
    play: async () => { plays += 1; },
  } as unknown as HTMLAudioElement;
  Object.defineProperty(globalThis, "document", { configurable: true, value: {
    createElement: () => player,
    body: { appendChild: () => { appended += 1; } },
  } });
  class Stream {
    constructor(public tracks: MediaStreamTrack[]) {}
  }
  Object.defineProperty(globalThis, "MediaStream", { configurable: true, value: Stream });
  const primed = primeCallAudio(null);
  await primed.started;
  const track = {} as MediaStreamTrack;
  const connected = await playRemoteCallTrack(primed.player, track, "siya", 1);
  expect(connected).toBe(primed.player);
  expect(appended).toBe(1);
  expect(plays).toBe(2);
  expect((connected.srcObject as unknown as Stream).tracks).toEqual([track]);
  expect(connected.muted).toBe(false);
});

test("speaker recovery reattaches the primed player removed after blocked playback", async () => {
  let appended = false;
  const player = {
    isConnected: false,
    play: async () => {},
  } as unknown as HTMLAudioElement;
  Object.defineProperty(globalThis, "document", { configurable: true, value: {
    body: { appendChild: () => { appended = true; } },
  } });
  const client: CallAudioClient = {
    getAudioPlayer: () => null,
    setVolume: () => {},
    getDailyCallObject: () => null,
  };
  expect(await resumeCallAudio(client, player)).toBe(player);
  expect(appended).toBe(true);
});

test("speaker recovery unmutes and plays existing remote audio at full volume", async () => {
  let played = false;
  let volume = 0;
  const player = { muted: true, volume: 0, play: async () => { played = true; } } as unknown as HTMLAudioElement;
  const client: CallAudioClient = { getAudioPlayer: () => player, setVolume: (value) => { volume = value; }, getDailyCallObject: () => null };
  expect(await resumeCallAudio(client, null)).toBe(player);
  expect(played).toBe(true);
  expect(player.muted).toBe(false);
  expect(player.volume).toBe(1);
  expect(volume).toBe(1);
});

test("blocked speaker recovery reports failure instead of claiming audio works", async () => {
  const player = { play: async () => { throw new Error("NotAllowedError"); } } as unknown as HTMLAudioElement;
  const client: CallAudioClient = { getAudioPlayer: () => player, setVolume: () => {}, getDailyCallObject: () => null };
  await expect(resumeCallAudio(client, null)).rejects.toThrow("phone blocked call audio");
});

test("speaker recovery never plays the patient's local microphone as assistant speech", async () => {
  const track = {} as MediaStreamTrack;
  const client: CallAudioClient = {
    getAudioPlayer: () => null, setVolume: () => {},
    getDailyCallObject: () => ({ participants: () => ({ local: { local: true, tracks: { audio: { persistentTrack: track } } } }), sendAppMessage: () => {} }),
  };
  await expect(resumeCallAudio(client, null)).rejects.toThrow("audio hasn't arrived");
});

test("recovers a remote track after the SDK removed a blocked audio player", async () => {
  const track = {} as MediaStreamTrack;
  let appended = false;
  let playable = "";
  let played = false;
  const player = { play: async () => { played = true; } } as unknown as HTMLAudioElement;
  Object.defineProperty(globalThis, "document", { configurable: true, value: {
    createElement: () => player,
    body: { appendChild: () => { appended = true; } },
  } });
  class Stream {
    constructor(public tracks: MediaStreamTrack[]) {}
  }
  Object.defineProperty(globalThis, "MediaStream", { configurable: true, value: Stream });
  const client: CallAudioClient = {
    getAudioPlayer: () => null, setVolume: () => {},
    getDailyCallObject: () => ({
      participants: () => ({ remote: { local: false, tracks: { audio: { persistentTrack: track } } } }),
      sendAppMessage: (message) => { playable = message; },
    }),
  };
  expect(await resumeCallAudio(client, null)).toBe(player);
  expect((player.srcObject as unknown as Stream).tracks).toEqual([track]);
  expect(appended).toBe(true);
  expect(played).toBe(true);
  expect(playable).toBe("playable");
});