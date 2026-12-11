import { byFame, type GameData, type RawPlayer } from "../../core";

/**
 * Kimdir bu?, the site's rules (futgrid_app/src/lib/games/pixel.js): a player's photo under 16 or
 * 24 tiles that open one by one, the face last. The sooner you name him, the more points.
 * No React Native imports, so `npm test` runs it on plain Node.
 */

export type Difficulty = "easy" | "normal" | "hard";
export type Era = "active" | "all";

export const GRIDS: Record<number, { cols: number; rows: number }> = {
  16: { cols: 4, rows: 4 },
  24: { cols: 4, rows: 6 },
};
const POOLS: Record<Difficulty, number> = { easy: 100, normal: 400, hard: 1200 };

export const GRID_OPTIONS = [
  { key: 16, label: "16 xana", sub: "4 × 4" },
  { key: 24, label: "24 xana", sub: "4 × 6, uzun" },
];
export const LEVELS: { key: Difficulty; label: string; sub: string }[] = [
  { key: "easy", label: "Asan", sub: "ən məşhurlar" },
  { key: "normal", label: "Orta", sub: "tanınmışlar" },
  { key: "hard", label: "Çətin", sub: "geniş seçim" },
];
export const ERAS: { key: Era; label: string; sub: string }[] = [
  { key: "active", label: "Aktiv", sub: "indiki futbolçular" },
  { key: "all", label: "Bütün zamanlar", sub: "legendlər daxil" },
];
export const SPEEDS = [2, 3, 4].map((n) => ({ key: n, label: `${n} san`, sub: "hər xana" }));
export const ROUNDS = [5, 10].map((n) => ({ key: n, label: `${n} futbolçu` }));
export const TARGETS = [3, 5].map((n) => ({ key: n, label: `${n} xal` }));

/** After the last tile: 8 more seconds. */
export const LAST_CALL = 8;
/** Same screen: 10 s to answer after the buzzer, and a wrong answer locks you for 4 tiles. */
export const ANSWER_TIME = 10;
export const LOCK_TILES = 4;

const pools = new WeakMap<GameData, Map<string, RawPlayer[]>>();

/** The best-known players with a photo (active only, or everyone). */
export function photoPool(data: GameData, difficulty: Difficulty, era: Era): RawPlayer[] {
  let byKey = pools.get(data);
  if (!byKey) pools.set(data, (byKey = new Map()));
  const key = `${difficulty}:${era}`;
  const known = byKey.get(key);
  if (known) return known;
  const players = era === "all" ? data.players : data.players.filter((p) => p.is_active !== false);
  const pool = players.filter((p) => p.photo_url).sort(byFame).slice(0, POOLS[difficulty] ?? POOLS.normal);
  byKey.set(key, pool);
  return pool;
}

export function pickPhoto(data: GameData, difficulty: Difficulty, era: Era, avoid: Set<number> = new Set(), random = Math.random): RawPlayer | null {
  const pool = photoPool(data, difficulty, era);
  const fresh = pool.filter((p) => !avoid.has(p.id));
  const list = fresh.length ? fresh : pool;
  return list[Math.floor(random() * list.length)] ?? null;
}

/**
 * The order the tiles open: two outer tiles first, then the face area and the edges take turns;
 * only the most central tile is kept for last (the site's revealOrder).
 */
export function revealOrder(size: number, random = Math.random): number[] {
  const { cols, rows } = GRIDS[size] ?? GRIDS[16]!;
  const face = { x: 0.5, y: 0.42 };
  const tiles: { i: number; d: number }[] = [];
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const x = (c + 0.5) / cols;
      const y = (r + 0.5) / rows;
      tiles.push({ i: r * cols + c, d: Math.hypot(x - face.x, (y - face.y) * 1.2) + random() * 0.04 });
    }
  tiles.sort((a, b) => a.d - b.d);
  const shuffle = <T,>(list: T[]): T[] => {
    const out = [...list];
    for (let k = out.length - 1; k > 0; k--) {
      const j = Math.floor(random() * (k + 1));
      [out[k], out[j]] = [out[j]!, out[k]!];
    }
    return out;
  };
  const innerCount = size >= 24 ? 8 : 6;
  const core = tiles[0]!;
  const inner = shuffle(tiles.slice(1, innerCount));
  const outer = shuffle(tiles.slice(innerCount));
  const order: number[] = [];
  for (let k = 0; k < 2 && outer.length; k++) order.push(outer.shift()!.i);
  let takeInner = true;
  while (inner.length || outer.length) {
    const src = (takeInner && inner.length) || !outer.length ? inner : outer;
    order.push(src.shift()!.i);
    takeInner = !takeInner;
  }
  return [...order, core.i];
}

/** Points for a right answer with `opened` tiles open: 16 at the start, at least 1. */
export const pointsFor = (size: number, opened: number) => Math.max(1, size - opened + 1);
