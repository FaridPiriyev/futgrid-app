import { clubFameTier, countryFameTier, playerRating, type GameData, type RawPlayer } from "../../core";
import { countryLabel } from "../shared/labels";
import winners from "./trophy-winners.json";

/**
 * Açıq Artırma's hidden-player mode, as on the site (lib/games/auctionClues.js): the lot shows a
 * clue ("FC Barcelona ilə Çempionlar Liqası qazanıb"), the player is revealed after the sale.
 */

const POSITIONS = ["GK", "DF", "MF", "FW"];
const MIN_CANDIDATES = 3;

const TROPHY_LABEL: Record<string, string> = {
  ucl: "Çempionlar Liqası",
  europa_league: "Avropa Liqası",
  premier_league: "Premyer Liqa",
  la_liga: "La Liga",
  serie_a: "Serie A",
  bundesliga: "Bundesliqa",
  ligue_1: "Liqa 1",
  world_cup: "Dünya Kuboku",
  euro: "Avropa Çempionatı",
  copa_america: "Kopa Amerika",
};
const CLUB_TROPHIES = ["ucl", "europa_league", "premier_league", "la_liga", "serie_a", "bundesliga", "ligue_1"];
const NATION_TROPHIES = ["world_cup", "euro", "copa_america"];

type Winners = { trophies?: Record<string, { end?: string; seasons: Record<string, string> }> };
const WINNERS = winners as unknown as Winners;

const trophyCount = (p: RawPlayer, id: string) => p.trophies?.find((t) => t.id === id)?.count ?? 0;
const DAY = 86400000;
const time = (s?: string | null) => (s ? new Date(s).getTime() : NaN);

type Stint = { club_id: number; from?: string | null; to?: string | null };
function wasAt(p: RawPlayer, clubId: number, when: number) {
  for (const s of ((p as { club_stints?: Stint[] }).club_stints ?? [])) {
    if (s.club_id !== clubId) continue;
    const from = time(s.from);
    const to = s.to ? time(s.to) : Date.now();
    if (from - 60 * DAY <= when && when <= to + 200 * DAY) return true;
  }
  return false;
}

const eligible = (p: RawPlayer) =>
  Boolean(p.position) && POSITIONS.includes(p.position!) && Math.max(p.market_value?.highest_eur ?? 0, p.market_value?.amount_eur ?? 0) >= 2e6;

function seasonsWon(trophyId: string, slugOrCode: string | undefined) {
  const t = WINNERS.trophies?.[trophyId];
  if (!t) return [];
  const [mm, dd] = (t.end ?? "05-30").split("-");
  return Object.entries(t.seasons)
    .filter(([, w]) => w === slugOrCode)
    .map(([season]) => {
      const year = Number(season.slice(0, 4)) + (season.includes("-") ? 1 : 0);
      return new Date(`${year}-${mm}-${dd}`).getTime();
    });
}

type ClueDef = { key: string; label: () => string; byPos: Record<string, number[]>; weight: number };
export type Clue = { key: string; label: () => string; count: number; best: number };

const cache = new WeakMap<GameData, ClueDef[]>();

export function buildClueIndex(data: GameData): ClueDef[] {
  const hit = cache.get(data);
  if (hit) return hit;
  const players = data.players.filter(eligible);
  const clues: ClueDef[] = [];
  const add = (key: string, label: () => string, list: RawPlayer[], weight: number) => {
    const byPos: Record<string, number[]> = {};
    for (const p of list) (byPos[p.position!] ??= []).push(p.id);
    clues.push({ key, label, byPos, weight });
  };

  const famousClubs = data.clubs.filter((c) => clubFameTier(c) === 1);

  for (const c of famousClubs) {
    for (const trophyId of CLUB_TROPHIES) {
      const dates = seasonsWon(trophyId, c.slug);
      if (!dates.length) continue;
      const list = players.filter((p) => trophyCount(p, trophyId) > 0 && dates.some((d) => wasAt(p, c.id, d)));
      if (list.length >= MIN_CANDIDATES) add(`wonwith:${c.id}:${trophyId}`, () => `${c.name} ilə ${TROPHY_LABEL[trophyId]} qazanıb`, list, trophyId === "ucl" ? 3 : 2);
    }
  }

  for (const trophyId of NATION_TROPHIES) {
    const codes = new Set(Object.values(WINNERS.trophies?.[trophyId]?.seasons ?? {}));
    for (const code of codes) {
      const list = players.filter((p) => p.nationality_code === code && trophyCount(p, trophyId) > 0);
      if (list.length >= MIN_CANDIDATES) add(`nation:${code}:${trophyId}`, () => `${countryLabel(data, code)} millisi ilə ${TROPHY_LABEL[trophyId]} qazanıb`, list, 3);
    }
  }

  {
    const list = players.filter((p) => trophyCount(p, "ballon_dor") > 0);
    if (list.length >= MIN_CANDIDATES) add("ballon", () => "Qızıl Top qazanıb", list, 2);
  }

  for (let i = 0; i < famousClubs.length; i++)
    for (let j = i + 1; j < famousClubs.length; j++) {
      const a = famousClubs[i]!;
      const b = famousClubs[j]!;
      const list = players.filter((p) => p.club_history?.includes(a.id) && p.club_history?.includes(b.id));
      if (list.length >= MIN_CANDIDATES) add(`pair:${a.id}:${b.id}`, () => `Həm ${a.name}, həm də ${b.name} klubunda oynayıb`, list, 1);
    }

  const famousCountries = [...new Set(players.map((p) => p.nationality_code))].filter((code): code is string => Boolean(code) && countryFameTier(code!) === 1);
  for (const c of famousClubs)
    for (const code of famousCountries) {
      const list = players.filter((p) => p.nationality_code === code && p.club_history?.includes(c.id));
      if (list.length >= MIN_CANDIDATES) add(`cc:${c.id}:${code}`, () => `${countryLabel(data, code)} vətəndaşı, ${c.name} klubunda oynayıb`, list, 1);
    }

  cache.set(data, clues);
  return clues;
}

export function pickClue(data: GameData, pos: string, used: Set<number>, random: () => number): { player: RawPlayer; clue: Clue; expected: number } | null {
  const options = buildClueIndex(data)
    .map((c) => ({ c, ids: (c.byPos[pos] ?? []).filter((id) => !used.has(id)) }))
    .filter(({ ids }) => ids.length >= MIN_CANDIDATES);
  if (!options.length) return null;
  const total = options.reduce((s, o) => s + o.c.weight, 0);
  let r = random() * total;
  let pick = options[0]!;
  for (const o of options) {
    r -= o.c.weight;
    if (r < 0) {
      pick = o;
      break;
    }
  }
  const player = data.playersById.get(pick.ids[Math.floor(random() * pick.ids.length)]!)!;
  const ratings = pick.ids.map((id) => playerRating(data.playersById.get(id)!));
  const expected = Math.round(ratings.reduce((s, x) => s + x, 0) / ratings.length);
  return { player, clue: { key: pick.c.key, label: pick.c.label, count: pick.ids.length, best: Math.max(...ratings) }, expected };
}
