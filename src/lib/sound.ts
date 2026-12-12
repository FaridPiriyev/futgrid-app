import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from "expo-audio";
import { useEffect, useRef, useState } from "react";
import { getPref, setPref } from "./prefs";

/**
 * The site's sound effects (futgrid_app/src/lib/sound.js). The site synthesizes them with Web
 * Audio; these files are that same code rendered once (scripts/render-sounds), so they sound the
 * same. Names, cue() and useCountdownTicks() work like the site's. On/off is remembered.
 * Effects mix with music from other apps and follow the phone's silent switch.
 */

export type SoundName =
  | "tap"
  | "pop"
  | "correct"
  | "wrong"
  | "turn"
  | "tick"
  | "tickUrgent"
  | "whistle"
  | "reveal"
  | "streak"
  | "coin"
  | "gavel"
  | "win"
  | "lose"
  | "finish"
  | "achievement";

const FILES: Record<SoundName, number> = {
  tap: require("../../assets/sounds/tap.wav"),
  pop: require("../../assets/sounds/pop.wav"),
  correct: require("../../assets/sounds/correct.wav"),
  wrong: require("../../assets/sounds/wrong.wav"),
  turn: require("../../assets/sounds/turn.wav"),
  tick: require("../../assets/sounds/tick.wav"),
  tickUrgent: require("../../assets/sounds/tickUrgent.wav"),
  whistle: require("../../assets/sounds/whistle.wav"),
  reveal: require("../../assets/sounds/reveal.wav"),
  streak: require("../../assets/sounds/streak.wav"),
  coin: require("../../assets/sounds/coin.wav"),
  gavel: require("../../assets/sounds/gavel.wav"),
  win: require("../../assets/sounds/win.wav"),
  lose: require("../../assets/sounds/lose.wav"),
  finish: require("../../assets/sounds/finish.wav"),
  achievement: require("../../assets/sounds/achievement.wav"),
};

const KEY = "sound";
let enabled = getPref<boolean>(KEY, true) !== false;
const listeners = new Set<(on: boolean) => void>();

export const soundEnabled = () => enabled;

export function setSoundEnabled(value: boolean) {
  enabled = Boolean(value);
  setPref(KEY, enabled);
  listeners.forEach((fn) => fn(enabled));
  if (enabled) play("correct");
}

export function useSoundEnabled() {
  const [value, setValue] = useState(enabled);
  useEffect(() => {
    listeners.add(setValue);
    return () => {
      listeners.delete(setValue);
    };
  }, []);
  return value;
}

// Two players per sound, so a sound can start again while the last one still rings.
const players = new Map<SoundName, AudioPlayer[]>();
const turn = new Map<SoundName, number>();
let modeSet = false;

function playerFor(name: SoundName): AudioPlayer {
  let list = players.get(name);
  if (!list) {
    list = [createAudioPlayer(FILES[name])];
    players.set(name, list);
  }
  const free = list.find((p) => !p.playing);
  if (free) return free;
  if (list.length < 2) {
    const extra = createAudioPlayer(FILES[name]);
    list.push(extra);
    return extra;
  }
  const i = ((turn.get(name) ?? 0) + 1) % list.length;
  turn.set(name, i);
  return list[i]!;
}

/** Loads the files ahead, so the first effect plays without a delay. */
export function preloadSounds() {
  for (const name of Object.keys(FILES) as SoundName[]) {
    try {
      if (!players.has(name)) players.set(name, [createAudioPlayer(FILES[name])]);
    } catch {
      // audio is optional
    }
  }
}

/**
 * Plays one of: tap, pop, correct, wrong, turn, tick, tickUrgent, whistle, reveal, streak,
 * coin, gavel, win, lose, finish, achievement. Silent when muted.
 */
export function play(name: SoundName) {
  if (!enabled) return;
  try {
    if (!modeSet) {
      modeSet = true;
      void setAudioModeAsync({ playsInSilentMode: false, interruptionMode: "mixWithOthers" }).catch(() => {});
    }
    const player = playerFor(name);
    if (player.currentTime > 0) {
      void player
        .seekTo(0)
        .then(() => player.play())
        .catch(() => {});
    } else player.play();
  } catch {
    // audio is optional
  }
}

type Message = { bad?: boolean; ok?: boolean; type?: string; tone?: string } | null | undefined;

/**
 * Plays the sound a game message calls for and returns the message, so it can wrap a
 * setter: setMessage(cue({ bad: true, text })). Same rules as the site.
 */
export function cue<const T extends Message>(message: T): T {
  if (!message || typeof message !== "object") return message;
  const type = message.type ?? message.tone;
  if (message.bad === true || message.ok === false || type === "wrong" || type === "bad" || type === "error") play("wrong");
  else if (message.bad === false || message.ok === true || type === "ok" || type === "correct" || type === "good") play("correct");
  return message;
}

/**
 * Clock ticks for the last seconds of a countdown: call with the whole seconds left.
 * Ticks once per second from `from` down to 1, sharper for the last three.
 */
export function useCountdownTicks(secondsLeft: number | null | undefined, active = true, from = 5) {
  const last = useRef<number | null>(null);
  useEffect(() => {
    const s = Math.ceil(Number(secondsLeft));
    if (!active || !Number.isFinite(s) || s < 1 || s > from || last.current === s) {
      if (!active || s > from) last.current = null;
      return;
    }
    last.current = s;
    play(s <= 3 ? "tickUrgent" : "tick");
  }, [secondsLeft, active, from]);
}

/** Plays a sound once when a screen opens (the site's whistle when a game starts). */
export function useSoundOnMount(name: SoundName) {
  useEffect(() => {
    play(name);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
}
