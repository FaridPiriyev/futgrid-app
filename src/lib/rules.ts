/**
 * Pure game rules shared by the screens. No React, no imports, so `npm test` can run them
 * straight in Node.
 */

/** Same normalisation as the site (packages/game-core/src/data.ts): accents off, ə→e, ı→i. */
export function norm(value: unknown): string {
  return String(value ?? "")
    .toLowerCase()
    .replace(/ø/g, "o")
    .replace(/ə/g, "e")
    .replace(/ı/g, "i")
    .replace(/æ/g, "ae")
    .replace(/ß/g, "ss")
    .replace(/đ/g, "d")
    .replace(/ł/g, "l")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** A player in the offline name index: [id, name, nationality, aliases?]. */
export type IndexedPlayer = [number, string, string, string[]?];

export interface SearchEntry {
  id: number;
  name: string;
  country: string;
  keys: string[];
}

export function buildSearch(players: IndexedPlayer[]): SearchEntry[] {
  return players.map(([id, name, country, aliases]) => ({
    id,
    name,
    country,
    keys: [name, ...(aliases ?? [])].map(norm),
  }));
}

/**
 * Names that match what was typed: every typed word must start a word of the name
 * ("mes" finds Lionel Messi, "c ron" finds Cristiano Ronaldo). The index is ordered by
 * fame, so better-known players come first.
 */
export function searchPlayers(index: SearchEntry[], query: string, limit = 6): SearchEntry[] {
  const words = norm(query).split(" ").filter(Boolean);
  if (!words.length || words.join("").length < 2) return [];
  const out: SearchEntry[] = [];
  for (const entry of index) {
    const hit = entry.keys.some((key) => {
      const parts = key.split(" ");
      return words.every((word) => parts.some((part) => part.startsWith(word)));
    });
    if (hit) {
      out.push(entry);
      if (out.length >= limit) break;
    }
  }
  return out;
}

/**
 * Upper case the Azerbaijani way: i → İ (RN's textTransform ignores the language and
 * would write "BILIK" for "Bilik").
 */
export function caps(text: string): string {
  return text.replace(/i/g, "İ").toUpperCase();
}

export type Mark = "hit" | "near" | "miss";

/** Wordle colours, same as the site: green = right place, yellow = in the word. */
export function evaluate(guess: string, answer: string): Mark[] {
  const result: Mark[] = Array.from({ length: guess.length }, () => "miss");
  const left: Record<string, number> = {};
  for (let i = 0; i < answer.length; i++) {
    if (guess[i] === answer[i]) result[i] = "hit";
    else left[answer[i] ?? ""] = (left[answer[i] ?? ""] ?? 0) + 1;
  }
  for (let i = 0; i < guess.length; i++) {
    if (result[i] === "hit") continue;
    const char = guess[i] ?? "";
    if ((left[char] ?? 0) > 0) {
      result[i] = "near";
      left[char] = (left[char] ?? 0) - 1;
    }
  }
  return result;
}

export const LIVES = 3;
export const WORDLE_TRIES = 6;

/** Stars for a won level: lives left (3, 2 or 1). Wordle: solved in 1-3 tries 3★, 4-5 2★, 6 1★. */
export function starsFromLives(livesLeft: number): number {
  return Math.max(1, Math.min(3, livesLeft));
}

export function wordleStars(triesUsed: number): number {
  if (triesUsed <= 3) return 3;
  if (triesUsed <= 5) return 2;
  return 1;
}

/** Level n opens once the level before it has at least one star. */
export function isUnlocked(stars: Record<string, number> | undefined, n: number): boolean {
  return n <= 1 || (stars?.[String(n - 1)] ?? 0) > 0;
}

/** First level not yet won (or the last one if all are won). */
export function nextLevel(stars: Record<string, number> | undefined, total: number): number {
  for (let n = 1; n <= total; n++) if (!(stars?.[String(n)] ?? 0)) return n;
  return total;
}

/** Club order: is the arrangement right? Clubs can repeat (a player returning), so compare names. */
export function sameOrder(picked: string[], path: string[]): boolean {
  return picked.length === path.length && picked.every((club, i) => club === path[i]);
}

/** X0X: the lines of the grid and whether a set of filled cells holds one. */
export const LINES = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6],
] as const;

export function completedLine(filled: Set<number>): readonly number[] | null {
  return LINES.find((line) => line.every((cell) => filled.has(cell))) ?? null;
}

/** Can a line still be made with the cells that are not lost? */
export function lineStillPossible(lost: Set<number>): boolean {
  return LINES.some((line) => line.every((cell) => !lost.has(cell)));
}

/** Market value as the site writes it: "€85 mln", "€750 min". */
export function money(eur: number): string {
  if (eur >= 1e6) {
    const m = eur / 1e6;
    return `€${m >= 10 ? Math.round(m) : m.toFixed(1).replace(/\.0$/, "")} mln`;
  }
  return `€${Math.round(eur / 1e3)} min`;
}
