/**
 * Yüksək yoxsa Aşağı?, pure rules (no React Native here, so it runs in `npm test`).
 *
 * Practice games are the site's own rules, line for line (futgrid_app/src/lib/games/higherLower.js):
 * the same pool per difficulty, the same weighted pick, the same "band" that brings the two
 * values closer as the streak grows, and the same ladder for the line mode.
 *
 * A ranked game plays the server's puzzle instead (game-core buildHigherLowerPuzzle from the
 * session seed): the server checks every answer against that sequence of 20 pairs, so the app
 * must show exactly those pairs or right answers would be scored wrong.
 */
import { byFame } from "../../core/fame";
import type { GameData, RawPlayer } from "../../core/types";

export type Difficulty = "easy" | "normal" | "hard";
export type Direction = "up" | "down";
export type LineAnswer = Direction | "equal";
export type Mode = "compare" | "line";
type Random = () => number;

export const DIFFICULTIES: { key: Difficulty; label: string; sub: string }[] = [
  { key: "easy", label: "Asan", sub: "ən məşhurlar" },
  { key: "normal", label: "Normal", sub: "tanınmışlar" },
  { key: "hard", label: "Çətin", sub: "hamısı" },
];

export const MODES: { key: Mode; label: string; sub: string }[] = [
  { key: "compare", label: "İki oyunçu", sub: "Kimin dəyəri yüksəkdir? Reytinqli" },
  { key: "line", label: "Rəqəmlə", sub: "Çox, az, yoxsa bərabər? Məşq" },
];

/** Pairs in one ranked session (the site sends the same). */
export const RANKED_ROUNDS = 20;
/** How long the revealed value stays before the next pair (site: 1500 ms; line mode 1400 ms). */
export const NEXT_MS = 1500;
export const LINE_NEXT_MS = 1400;
export const REVEAL_MS = 900;

/** Market value of an active player; retired players have none. */
export const valueOf = (p: RawPlayer): number | undefined =>
  p.is_active !== false ? p.market_value?.amount_eur : undefined;

/** €110m, €8.5m, €750k: the site's format. */
export function euro(n: number | undefined): string {
  if (!n) return "€0";
  if (n >= 1e6) {
    const m = n / 1e6;
    return `€${m >= 10 ? Math.round(m) : Number(m.toFixed(1))}m`;
  }
  if (n >= 1e3) return `€${Math.round(n / 1e3)}k`;
  return `€${n}`;
}

// ---- pool -----------------------------------------------------------------------------------
const POOL_SIZE: Record<Difficulty, number> = { easy: 200, normal: 450, hard: 5000 };
const MIN_VALUE: Record<Difficulty, number> = { easy: 20e6, normal: 8e6, hard: 1e6 };
const TOP_BY_VALUE: Record<Difficulty, number> = { easy: 250, normal: 400, hard: 800 };

/** The best-known players above a minimum value, plus the most valuable ones. */
export function buildPool(data: GameData, difficulty: Difficulty): RawPlayer[] {
  const size = POOL_SIZE[difficulty] ?? POOL_SIZE.normal;
  const min = MIN_VALUE[difficulty] ?? MIN_VALUE.normal;
  const valued = data.players.filter((p) => (valueOf(p) ?? 0) > 0);
  const famous = valued
    .filter((p) => (valueOf(p) ?? 0) >= min)
    .sort(byFame)
    .slice(0, size);
  const rich = [...valued]
    .sort((a, b) => (valueOf(b) ?? 0) - (valueOf(a) ?? 0))
    .slice(0, TOP_BY_VALUE[difficulty] ?? TOP_BY_VALUE.normal);
  const seen = new Set<number>();
  const pool: RawPlayer[] = [];
  for (const p of [...famous, ...rich]) {
    if (seen.has(p.id)) continue;
    seen.add(p.id);
    pool.push(p);
  }
  return pool.length >= 2 ? pool : valued.sort(byFame).slice(0, size);
}

// ---- picking pairs --------------------------------------------------------------------------
const weightOf = (p: RawPlayer) => Math.pow(Math.max(1, (valueOf(p) ?? 0) / 1e6), 0.7);

function weightedPick(list: RawPlayer[], random: Random): RawPlayer | null {
  let total = 0;
  for (const p of list) total += weightOf(p);
  let r = random() * total;
  for (const p of list) {
    r -= weightOf(p);
    if (r <= 0) return p;
  }
  return list[list.length - 1] ?? null;
}

/** How far apart the two values may be: wide at first, closer as the streak grows. */
function band(streak: number): number {
  if (streak < 4) return 4;
  if (streak < 10) return 2.5;
  if (streak < 18) return 1.8;
  return 1.4;
}

export function pickChallenger(
  pool: RawPlayer[],
  a: RawPlayer,
  streak: number,
  recent: Set<number>,
  random: Random,
): RawPlayer | null {
  const va = valueOf(a) ?? 0;
  const k = va < 15e6 ? Math.max(band(streak), 8) : band(streak);
  const ok = (b: RawPlayer | undefined) => {
    if (!b || b.id === a.id || recent.has(b.id)) return false;
    const vb = valueOf(b) ?? 0;
    if (vb === va) return false;
    return Math.max(va, vb) / Math.max(1, Math.min(va, vb)) <= k;
  };
  const candidates = pool.filter(ok);
  if (candidates.length) return weightedPick(candidates, random);
  const rest = pool.filter((b) => b && b.id !== a.id && !recent.has(b.id));
  return rest.length ? weightedPick(rest, random) : (pool.find((p) => p.id !== a.id) ?? null);
}

export function firstRound(pool: RawPlayer[], random: Random): { a: RawPlayer; b: RawPlayer } | null {
  if (pool.length < 2) return null;
  const a = weightedPick(pool, random);
  if (!a) return null;
  const b = pickChallenger(pool, a, 0, new Set(), random);
  return b ? { a, b } : null;
}

/** Equal values count as right either way. */
export function isCorrect(a: RawPlayer, b: RawPlayer, dir: Direction): boolean {
  const va = valueOf(a) ?? 0;
  const vb = valueOf(b) ?? 0;
  if (va === vb) return true;
  return dir === "up" ? vb > va : vb < va;
}

/** The ids the site keeps out of the next picks: the last 40, then the new challenger. */
export function nextRecent(recent: number[], a: RawPlayer): number[] {
  return [...recent, a.id].slice(-40);
}

// ---- ranked: the server's sequence ------------------------------------------------------------
export type RankedPair = { a: RawPlayer; b: RawPlayer };

/** The pairs of a ranked puzzle (core buildPuzzle "higherLower"), as players. */
export function rankedPairs(data: GameData, sequence: { aId: number; bId: number }[]): RankedPair[] {
  const out: RankedPair[] = [];
  for (const round of sequence) {
    const a = data.playersById.get(round.aId);
    const b = data.playersById.get(round.bId);
    if (!a || !b) break;
    out.push({ a, b });
  }
  return out;
}

// ---- line mode ------------------------------------------------------------------------------
const LADDER = [
  0.1, 0.15, 0.2, 0.25, 0.3, 0.35, 0.4, 0.45, 0.5, 0.6, 0.7, 0.8, 0.9, 1, 1.2, 1.5, 1.8, 2, 2.5, 3, 3.5,
  4, 4.5, 5, 6, 7, 8, 9, 10, 12, 13, 14, 15, 16, 18, 20, 22, 25, 28, 30, 32, 35, 38, 40, 45, 50, 55, 60,
  65, 70, 75, 80, 85, 90, 100, 110, 120, 130, 140, 150, 160, 170, 180, 200, 220, 250,
].map((m) => m * 1e6);

/** The number to compare with: the exact value a quarter of the time, else 1 to 3 steps away. */
export function pickLine(player: RawPlayer, random: Random): number {
  const v = valueOf(player) ?? 0;
  if (random() < 0.25) return v;
  let i = LADDER.findIndex((x) => x >= v);
  if (i < 0) i = LADDER.length - 1;
  const step = 1 + Math.floor(random() * 3);
  const dir = random() < 0.5 ? -1 : 1;
  let j = Math.max(0, Math.min(LADDER.length - 1, i + dir * step));
  if (LADDER[j] === v) j = Math.max(0, Math.min(LADDER.length - 1, j + (dir > 0 ? 1 : -1)));
  return LADDER[j] === v ? v * (dir > 0 ? 1.2 : 0.8) : LADDER[j]!;
}

export function lineAnswer(player: RawPlayer, line: number): LineAnswer {
  const v = valueOf(player) ?? 0;
  if (v === line) return "equal";
  return v > line ? "up" : "down";
}

export function pickLinePlayer(pool: RawPlayer[], recent: Set<number>, random: Random): RawPlayer | null {
  const options = pool.filter((p) => !recent.has(p.id));
  return weightedPick(options.length ? options : pool, random);
}

/** Line mode keeps the last ids out of the next pick: after 60 it keeps the newest 40. */
export function lineRecent(recent: Set<number>, id: number): Set<number> {
  const next = new Set(recent);
  next.add(id);
  return next.size > 60 ? new Set([...next].slice(-40)) : next;
}

export const LINE_CHOICES: { dir: LineAnswer; label: string }[] = [
  { dir: "up", label: "Çoxdur" },
  { dir: "equal", label: "Bərabərdir" },
  { dir: "down", label: "Azdır" },
];
