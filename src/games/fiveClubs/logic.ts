import { pickClubs, type GameData, type RawClub, type RawPlayer } from "../../core";

/**
 * 5 klub, the site's rules (futgrid_app/src/lib/games/fiveClubs.js). The five clubs come from
 * game-core's pickClubs, the code the server checks a ranked game with.
 * No React Native imports, so `npm test` runs it on plain Node.
 */

export type Difficulty = "easy" | "normal" | "hard";

export const DIFFICULTIES: { key: Difficulty; label: string; sub: string }[] = [
  { key: "easy", label: "Asan", sub: "ən məşhur klublar" },
  { key: "normal", label: "Normal", sub: "tanınmış klublar" },
  { key: "hard", label: "Çətin", sub: "bütün klublar" },
];

export const TIMES: { key: number; label: string }[] = [
  { key: 60, label: "1 dəq" },
  { key: 120, label: "2 dəq" },
  { key: 180, label: "3 dəq" },
];

/** The site's reel: the first card stops after 1.1 s, the next ones 260 ms apart. */
export const SPIN_FIRST_STOP = 1100;
export const SPIN_STEP = 260;
export const SHUFFLE_MS = 95;

export type ClubSet = { clubs: RawClub[]; answers: { player: RawPlayer; count: number }[] };

/** Five clubs and every player who played in two or more of them (most clubs, most famous first). */
export function newSet(data: GameData, difficulty: Difficulty, random: () => number): ClubSet | null {
  const set = pickClubs(data, difficulty, random);
  if (!set) return null;
  return {
    clubs: set.clubs,
    answers: set.answers
      .map((a) => ({ player: data.playersById.get(a.playerId)!, count: a.count }))
      .filter((a) => a.player),
  };
}

/** Which of the five clubs the player played in. */
export function clubsOf(clubs: RawClub[], player: RawPlayer): RawClub[] {
  const ids = new Set(player.club_history ?? []);
  return clubs.filter((c) => ids.has(c.id));
}

export type Check =
  | { ok: true; clubs: RawClub[] }
  | { ok: false; wrong?: boolean; text: string };

/** The site's guess check: at least two clubs chosen, not found before, played in all of them. */
export function checkGuess(chosen: RawClub[], foundIds: Set<number>, player: RawPlayer, clubs: RawClub[]): Check {
  if (chosen.length < 2) return { ok: false, text: "Əvvəl ən azı 2 klub seç" };
  if (foundIds.has(player.id)) return { ok: false, text: `${player.name} artıq yazılıb` };
  const played = new Set(clubsOf(clubs, player).map((c) => c.id));
  const missing = chosen.filter((c) => !played.has(c.id));
  if (missing.length) return { ok: false, wrong: true, text: `${player.name} bu klubda oynamayıb: ${missing.map((c) => c.name).join(", ")}` };
  return { ok: true, clubs: chosen };
}

/** "1:05" */
export const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
