import { entityIndex, norm, type Entity, type GameData, type RawClub, type RawPlayer } from "../../core";
import { countryLabel } from "./labels";

/**
 * Player and club search for the answer boxes, the same ranking as the site
 * (futgrid_app/src/lib/data.js searchPlayers, lib/games/common.js searchEntities).
 * No React Native imports, so `npm test` runs it on plain Node.
 */

type PlayerIndex = { name: string; aka: string[]; tokens: string[] };
type ClubEntry = { club: RawClub; name: string; size: number };
type Index = { players: Map<number, PlayerIndex>; clubs: ClubEntry[] };

const indexes = new WeakMap<GameData, Index>();

function indexOf(data: GameData): Index {
  const known = indexes.get(data);
  if (known) return known;
  const players = new Map<number, PlayerIndex>();
  for (const p of data.players) {
    const name = norm(p.name);
    const aka = (Array.isArray(p.aka) ? (p.aka as string[]) : []).map(norm).filter(Boolean);
    players.set(p.id, { name, aka, tokens: [...new Set([name, ...aka].join(" ").split(" "))] });
  }
  const clubs = data.clubs
    .filter((c) => data.playersByClub.get(c.id)?.size)
    .map((club) => ({ club, name: norm(club.name), size: data.playersByClub.get(club.id)?.size ?? 0 }));
  const index = { players, clubs };
  indexes.set(data, index);
  return index;
}

/** Build the index ahead of time (the first search would otherwise pay for it). */
export const prepareSearch = (data: GameData) => void indexOf(data);

const SEARCH_TROPHY: Record<string, number> = { ballon_dor: 2, world_cup: 1.5, ucl: 1, euro: 0.8, copa_america: 0.8 };

export function searchPlayers(data: GameData, query: string, limit = 8): RawPlayer[] {
  const q = norm(query);
  if (q.length < 2) return [];
  const words = q.split(" ");
  const lastWord = words[words.length - 1]!;
  const { players } = indexOf(data);
  const hits: { p: RawPlayer; rank: number; score: number }[] = [];

  for (const p of data.players) {
    const idx = players.get(p.id)!;
    if (!words.every((w) => idx.tokens.some((t) => t.startsWith(w)))) continue;
    const mv = p.market_value ?? {};
    const money = Math.max(mv.amount_eur ?? 0, (mv.highest_eur ?? 0) * 0.5);
    const legend = !money && p.is_active === false ? 8 : 0;
    let cups = 0;
    for (const t of p.trophies ?? []) cups += SEARCH_TROPHY[t.id] ?? 0;
    const fame =
      Math.max(Math.log10(money + 1e4), legend) + Math.min(p.international?.caps ?? 0, 150) / 60 + Math.min(cups, 2);
    const names = [idx.name, ...idx.aka];
    const bonus = names.some((n) => n.startsWith(q))
      ? 1
      : names.some((n) => (n.split(" ").at(-1) ?? "").startsWith(lastWord))
        ? 0.8
        : 0;
    hits.push({ p, rank: names.includes(q) ? 0 : 1, score: fame + bonus });
  }

  hits.sort((a, b) => a.rank - b.rank || b.score - a.score);
  return hits.slice(0, limit).map((h) => h.p);
}

export function searchClubs(data: GameData, query: string, limit = 8): RawClub[] {
  const q = norm(query);
  if (q.length < 2) return [];
  const words = q.split(" ");
  const hits: { club: RawClub; rank: number; size: number }[] = [];
  for (const e of indexOf(data).clubs) {
    if (!words.every((w) => e.name.split(" ").some((t) => t.startsWith(w)) || e.name.includes(w))) continue;
    hits.push({ club: e.club, rank: e.name === q ? 0 : e.name.startsWith(q) ? 1 : 2, size: e.size });
  }
  hits.sort((a, b) => a.rank - b.rank || b.size - a.size);
  return hits.slice(0, limit).map((h) => h.club);
}

/** "1987 · FW · AR" under a name in the search list. */
export const playerMeta = (p: RawPlayer): string =>
  [p.birth_date?.slice(0, 4) ?? null, p.position, p.nationality_code].filter(Boolean).join(" · ");

// ---- typed names (no suggestions): İki hərf ---------------------------------------------------------
type NameMaps = { full: Map<string, RawPlayer[]>; surnames: Map<string, RawPlayer[]> };
const nameMaps = new WeakMap<GameData, NameMaps>();

function namesOf(data: GameData): NameMaps {
  const known = nameMaps.get(data);
  if (known) return known;
  const { players } = indexOf(data);
  const full = new Map<string, RawPlayer[]>();
  const surnames = new Map<string, RawPlayer[]>();
  const add = (map: Map<string, RawPlayer[]>, key: string, p: RawPlayer, min = 1) => {
    if (!key || key.length < min) return;
    const list = map.get(key);
    if (!list) map.set(key, [p]);
    else if (!list.includes(p)) list.push(p);
  };
  for (const p of data.players) {
    const idx = players.get(p.id)!;
    for (const name of [idx.name, ...idx.aka]) {
      add(full, name, p);
      const t = name.split(" ");
      if (t.length > 2) add(full, `${t[0]} ${t[t.length - 1]}`, p);
    }
  }
  // Surnames ("messi", "de bruyne"), so a player can be named without the first name.
  for (const p of data.players) {
    const idx = players.get(p.id)!;
    for (const name of [idx.name, ...idx.aka]) {
      const t = name.split(" ");
      if (t.length < 2) continue;
      add(surnames, t[t.length - 1]!, p, 3);
      if (t.length > 2) add(surnames, t.slice(-2).join(" "), p, 3);
    }
  }
  const maps = { full, surnames };
  nameMaps.set(data, maps);
  return maps;
}

function editDistance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let best = i;
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j]! + 1, cur[j - 1]! + 1, prev[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (cur[j]! < best) best = cur[j]!;
    }
    if (best > max) return max + 1;
    prev = cur;
  }
  return prev[b.length]!;
}

function fuzzyHits(map: Map<string, RawPlayer[]>, q: string, max: number): RawPlayer[] {
  let best = max + 1;
  let hits: RawPlayer[] = [];
  const words = q.split(" ").length;
  for (const [key, list] of map) {
    if (key.split(" ").length !== words) continue;
    const d = editDistance(q, key, Math.min(max, best));
    if (d < best) {
      best = d;
      hits = [...list];
    } else if (d === best && d <= max) hits.push(...list);
  }
  return best <= max ? hits : [];
}

const marketValue = (p: RawPlayer) => Math.max(p.market_value?.amount_eur ?? 0, p.market_value?.highest_eur ?? 0);

/**
 * Players for a typed name: the full name, a known short name, or just the surname ("Messi").
 * Full names win over surnames; small typos are forgiven; most valuable first (the site's
 * findByFullName).
 */
export function findByFullName(data: GameData, text: string): RawPlayer[] {
  const q = norm(text);
  if (q.length < 3) return [];
  const byValue = (list: RawPlayer[]) => [...new Set(list)].sort((a, b) => marketValue(b) - marketValue(a));
  const { full, surnames } = namesOf(data);
  const exact = full.get(q) ?? [];
  const bySurname = surnames.get(q) ?? [];
  if (exact.length || bySurname.length) return [...new Set([...byValue(exact), ...byValue(bySurname)])];
  const max = q.length >= 12 ? 2 : q.length >= 6 ? 1 : 0;
  if (!max) return [];
  const hits = fuzzyHits(full, q, max);
  return byValue(hits.length ? hits : fuzzyHits(surnames, q, max));
}

// ---- clubs and countries together: 20 sual's "Öz sualın" -------------------------------------------------
const entityNames = new WeakMap<GameData, { e: Entity; name: string }[]>();

/** Clubs and countries for a typed name (the site's searchEntities; countries by Azerbaijani and English name). */
export function searchEntities(data: GameData, query: string, { types = ["club", "country"], limit = 8 }: { types?: string[]; limit?: number } = {}): Entity[] {
  const q = norm(query);
  if (q.length < 2) return [];
  let list = entityNames.get(data);
  if (!list) {
    const { clubs, countries } = entityIndex(data);
    list = [
      ...clubs.map((e) => ({ e, name: norm(e.label) })),
      ...countries.map((e) => {
        const info = data.countriesByCode.get(e.code ?? "");
        return { e, name: norm([countryLabel(data, e.code ?? ""), info?.name_en ?? ""].join(" ")) };
      }),
    ];
    entityNames.set(data, list);
  }
  const words = q.split(" ");
  const hits: { e: Entity; rank: number; size: number }[] = [];
  for (const { e, name } of list) {
    if (!types.includes(e.type)) continue;
    if (!words.every((w) => name.split(" ").some((t) => t.startsWith(w)) || name.includes(w))) continue;
    hits.push({ e, rank: name === q ? 0 : name.startsWith(q) ? 1 : 2, size: e.ids.size });
  }
  hits.sort((a, b) => a.rank - b.rank || b.size - a.size);
  return hits.slice(0, limit).map((h) => h.e);
}
