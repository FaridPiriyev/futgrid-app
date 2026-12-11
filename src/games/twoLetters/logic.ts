import { TWO_LETTERS, countFor, hasLetters, norm, playerFame, type GameData, type RawPlayer } from "../../core";

/**
 * İki hərf, the site's rules (futgrid_app/src/lib/games/twoLetters.js): two letters, write as many
 * players as you can whose name has both. game-core has the letter test (hasLetters) and the count;
 * this adds what only the screens use: which letters may be picked, examples, highlighting.
 * No React Native imports, so `npm test` runs it on plain Node.
 */

export { TWO_LETTERS as LETTERS, TWO_LETTERS_PENALTY as PENALTY, countFor, hasLetters } from "../../core";

export type Difficulty = "easy" | "normal" | "hard";

const RULES: Record<Difficulty, { pool: number; min: number }> = {
  easy: { pool: 600, min: 20 },
  normal: { pool: 2000, min: 8 },
  hard: { pool: Infinity, min: 3 },
};

export const DIFFICULTIES: { key: Difficulty; label: string; sub: string }[] = [
  { key: "easy", label: "Asan", sub: "çox cavablı" },
  { key: "normal", label: "Normal", sub: "orta" },
  { key: "hard", label: "Çətin", sub: "bütün hərflər" },
];
export const SOLO_TIMES = [30, 45, 60].map((n) => ({ key: n, label: `${n} san.`, sub: "hər raunda" }));
export const TURN_TIMES = [10, 15, 20].map((n) => ({ key: n, label: `${n} san.`, sub: "hər növbəyə" }));
export const ROUNDS = [3, 5, 10].map((n) => ({ key: n, label: `${n} raund` }));
export const TARGETS = [3, 5, 7].map((n) => ({ key: n, label: `${n} xal` }));

const cache = new WeakMap<GameData, { ranked: RawPlayer[]; options: Map<string, Record<string, boolean>> }>();
function prepared(data: GameData) {
  let c = cache.get(data);
  if (!c) {
    c = { ranked: [...data.players].sort((a, b) => playerFame(b) - playerFame(a)), options: new Map() };
    cache.set(data, c);
  }
  return c;
}

/**
 * Which letters can be picked: with a first letter, those that give enough players with it;
 * without one, those that pair with at least one letter.
 */
export function letterOptions(data: GameData, first: string | null, difficulty: Difficulty): Record<string, boolean> {
  const c = prepared(data);
  const key = `${difficulty}:${first ?? ""}`;
  const known = c.options.get(key);
  if (known) return known;
  const rule = RULES[difficulty] ?? RULES.normal;
  const out: Record<string, boolean> = {};
  for (const l of TWO_LETTERS) {
    if (first) out[l] = l !== first && countFor(data, first, l, difficulty) >= rule.min;
    else out[l] = TWO_LETTERS.some((m) => m !== l && countFor(data, l, m, difficulty) >= rule.min);
  }
  c.options.set(key, out);
  return out;
}

/** The best-known players with both letters (shown after a round). */
export function examples(data: GameData, a: string, b: string, exclude: RawPlayer[] = [], limit = 6): RawPlayer[] {
  const skip = new Set(exclude.map((p) => p.id));
  const out: RawPlayer[] = [];
  for (const p of prepared(data).ranked) {
    if (skip.has(p.id) || !hasLetters(data, p, a, b)) continue;
    out.push(p);
    if (out.length >= limit) break;
  }
  return out;
}

/** Each character of a name and whether it is the first or the second letter. */
export function highlight(name: string, a: string, b: string): { ch: string; mark: "a" | "b" | null }[] {
  const ka = a.toLowerCase();
  const kb = b.toLowerCase();
  return [...name].map((ch) => {
    const k = norm(ch);
    return { ch, mark: k === ka ? "a" : k === kb ? "b" : null };
  });
}
