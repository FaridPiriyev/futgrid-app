import { norm, type GameData, type RawClub, type RawPlayer } from "../../core";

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
