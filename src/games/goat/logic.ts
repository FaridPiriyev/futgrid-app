import { imageUrl } from "../../lib/images";
import { norm, shuffle, type GameData } from "../../core";
import { GOAT_PLAYERS, type GoatPlayer } from "./players";

/**
 * Tarixin ən yaxşısı, as on the site (lib/games/goat.js): a knock-out of 16–128 legends, two at a
 * time; the champion is "your greatest of all time" (history.ts keeps the result).
 */

export const SIZES = [16, 32, 64, 128];

export function roundName(size: number) {
  if (size === 2) return "Final";
  if (size === 4) return "Yarımfinal";
  if (size === 8) return "Çeyrək final";
  return `Son ${size}`;
}

export type Bracket = { alive: GoatPlayer[]; winners: GoatPlayer[]; index: number; out: Record<string, number>; champion?: GoatPlayer };

export function startBracket(size: number, random: () => number = Math.random): Bracket {
  const list = GOAT_PLAYERS.slice(0, size);
  return { alive: shuffle(list, random), winners: [], index: 0, out: {} };
}

export const pairOf = (state: Bracket): [GoatPlayer, GoatPlayer] => [state.alive[state.index * 2]!, state.alive[state.index * 2 + 1]!];

export const matchesIn = (state: Bracket) => state.alive.length / 2;

export function pick(state: Bracket, winner: GoatPlayer): Bracket {
  const [a, b] = pairOf(state);
  const loser = winner.id === a.id ? b : a;
  const out = { ...state.out, [loser.id]: state.alive.length };
  const winners = [...state.winners, winner];
  if (state.index + 1 < matchesIn(state)) return { ...state, winners, index: state.index + 1, out };
  if (winners.length === 1) return { alive: winners, winners: [], index: 0, out, champion: winner };
  return { alive: winners, winners: [], index: 0, out };
}

export type Standings = { champion: GoatPlayer; final: GoatPlayer[]; semi: GoatPlayer[]; quarter: GoatPlayer[] };

export function standings(state: Bracket, size: number): Standings {
  const list = GOAT_PLAYERS.slice(0, size);
  const groups = (n: number) => list.filter((p) => state.out[p.id] === n);
  return { champion: state.champion!, final: groups(2), semi: groups(4), quarter: groups(8) };
}

const COMMONS = (file?: string) =>
  file ? `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(file.replace(/ /g, "_"))}?width=640` : null;

const photoCache = new WeakMap<GameData, Map<string, string[]>>();

/** Photos to try for each legend: the Commons picture first, then the player's photo in the data. */
export function photoIndex(data: GameData | null): Map<string, string[]> {
  if (!data) return new Map(GOAT_PLAYERS.map((g) => [g.id, [COMMONS(g.photo)].filter((x): x is string => Boolean(x))]));
  const hit = photoCache.get(data);
  if (hit) return hit;
  const bySlug = new Map<string, (typeof data.players)[number]>();
  const byName = new Map<string, (typeof data.players)[number]>();
  for (const p of data.players) {
    if (!p.photo_url) continue;
    const better = (prev?: (typeof data.players)[number]) => !prev || (p.market_value?.highest_eur ?? 0) > (prev.market_value?.highest_eur ?? 0);
    if (p.slug && better(bySlug.get(p.slug))) bySlug.set(p.slug, p);
    const k = norm(p.name);
    if (better(byName.get(k))) byName.set(k, p);
  }
  const out = new Map<string, string[]>();
  for (const g of GOAT_PLAYERS) {
    const found = bySlug.get(g.id) ?? [g.name, ...(g.aliases ?? [])].map((n) => byName.get(norm(n))).find(Boolean);
    out.set(g.id, [...new Set([COMMONS(g.photo), imageUrl(typeof found?.photo_url === "string" ? found.photo_url : null)].filter((x): x is string => Boolean(x)))]);
  }
  photoCache.set(data, out);
  return out;
}
