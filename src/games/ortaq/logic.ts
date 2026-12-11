import { COMMON_DIFFICULTY, buildCategoryPool, entityIndex, shuffle, type Entity, type GameData } from "../../core";

/**
 * Ortaq oyunçu, as on the site (lib/games/common.js): a club and a club or a country; name a
 * player who played for both. Practice pairs come from the site's randomPair; a ranked game
 * takes the server's pairs (game-core buildPuzzle "orta"), so its answers are checked right.
 */

export type Pair = { a: Entity; b: Entity; key: string; answers: number };
export type Era = "active" | "all";
export type Difficulty = "easy" | "normal" | "hard";
export type Target = number | "unlimited";

export const ERAS: { key: Era; label: string; sub: string }[] = [
  { key: "active", label: "Aktiv", sub: "indiki heyətlər" },
  { key: "all", label: "Bütün zamanlar", sub: "legendlər daxil" },
];
export const LEVELS: { key: Difficulty; label: string; sub: string }[] = [
  { key: "easy", label: "Asan", sub: "ən məşhurlar" },
  { key: "normal", label: "Normal", sub: "tanınmışlar" },
  { key: "hard", label: "Çətin", sub: "hamısı" },
];
export const ROUNDS = [
  { key: 5, label: "5 sual" },
  { key: 10, label: "10 sual" },
  { key: 20, label: "20 sual" },
];
export const TARGETS: { key: Target; label: string }[] = [
  { key: 1, label: "1" },
  { key: 3, label: "3" },
  { key: 5, label: "5" },
  { key: 10, label: "10" },
  { key: "unlimited", label: "Limitsiz" },
];

const intersect = (a: Set<number>, b: Set<number>) => {
  const [s, l] = a.size < b.size ? [a, b] : [b, a];
  let n = 0;
  for (const id of s) if (l.has(id)) n++;
  return n;
};

/** Why two picks cannot be a question (same pick, two countries), or null. */
export function pairProblem(a: Entity | null, b: Entity | null): string | null {
  if (!a || !b) return null;
  if (a.key === b.key) return "Hər iki oyunçu eyni şeyi seçib.";
  if (a.type === "country" && b.type === "country") return "İki ölkə ola bilməz: ən azı biri klub olmalıdır.";
  return null;
}

/** The site's randomPair: a club first, then a club or (40%) a country, enough common players. */
export function randomPair(
  data: GameData,
  { difficulty = "normal", random = Math.random, avoid = new Set<string>(), tries = 400 }: { difficulty?: string; random?: () => number; avoid?: Set<string>; tries?: number } = {},
): Pair | null {
  const pool = buildCategoryPool(data);
  const { firstTier, maxTier, minAnswers } = COMMON_DIFFICULTY[difficulty] ?? COMMON_DIFFICULTY.normal!;
  for (let step = 0; step <= 2; step++) {
    const tier = Math.min(3, maxTier + step);
    const clubs = pool.club.filter((c) => c.tier <= tier);
    const firsts = pool.club.filter((c) => c.tier <= Math.min(3, firstTier + step));
    const countries = pool.country.filter((c) => c.tier <= tier);
    if (clubs.length < 2 || !firsts.length) continue;
    for (let t = 0; t < tries; t++) {
      const a = firsts[Math.floor(random() * firsts.length)]!;
      const second = random() < 0.4 && countries.length ? countries : clubs;
      const b = second[Math.floor(random() * second.length)]!;
      if (a.key === b.key || (a.type === "country" && b.type === "country")) continue;
      const key = [a.key, b.key].sort().join("|");
      if (avoid.has(key)) continue;
      const n = intersect(a.ids, b.ids);
      if (n < Math.max(1, minAnswers - step)) continue;
      const [first, other] = b.type === "country" ? [a, b] : shuffle([a, b], random);
      const byKey = entityIndex(data).byKey;
      return { a: byKey.get(first!.key)!, b: byKey.get(other!.key)!, key, answers: n };
    }
  }
  return null;
}
