import { clubFameTier, playerFame, playerRating, type GameData, type RawClub, type RawPlayer } from "../../core";
import { countryLabel } from "../shared/labels";
import { LEGEND_SQUADS } from "./legends";

/**
 * Ultimate 11, as on the site (lib/games/ultimate.js): 11 rounds; each round a club and a 5-year
 * era come up (or a legendary team: 2005 Milan, 2002 Brazil…) and you take one of its players.
 * Ratings stay hidden until the team is complete.
 */

export const ROUNDS = 11;
export const OPTIONS = 4;
const ERA_STEP = 5;
const FIRST_ERA = 1985;
const LEGEND_SHARE = 0.38;

export type Formation = "4-3-3" | "4-4-2" | "3-5-2";
export const FORMATIONS: Record<Formation, [string, string, number, number][]> = {
  "4-3-3": [
    ["GK", "GK", 50, 89],
    ["DF", "LB", 13, 67], ["DF", "CB", 37, 72], ["DF", "CB", 63, 72], ["DF", "RB", 87, 67],
    ["MF", "CM", 22, 46], ["MF", "CM", 50, 50], ["MF", "CM", 78, 46],
    ["FW", "LW", 16, 21], ["FW", "ST", 50, 15], ["FW", "RW", 84, 21],
  ],
  "4-4-2": [
    ["GK", "GK", 50, 89],
    ["DF", "LB", 13, 67], ["DF", "CB", 37, 72], ["DF", "CB", 63, 72], ["DF", "RB", 87, 67],
    ["MF", "LM", 13, 42], ["MF", "CM", 37, 47], ["MF", "CM", 63, 47], ["MF", "RM", 87, 42],
    ["FW", "ST", 34, 17], ["FW", "ST", 66, 17],
  ],
  "3-5-2": [
    ["GK", "GK", 50, 89],
    ["DF", "CB", 24, 70], ["DF", "CB", 50, 73], ["DF", "CB", 76, 70],
    ["MF", "LWB", 11, 45], ["MF", "CM", 31, 51], ["MF", "CAM", 50, 35], ["MF", "CM", 69, 51], ["MF", "RWB", 89, 45],
    ["FW", "ST", 34, 15], ["FW", "ST", 66, 15],
  ],
};

/** A player as Ultimate 11 sees it: a legend copy carries its own rating and role. */
export type UPlayer = RawPlayer & { _rating?: number; role?: string; stub?: boolean; height_cm?: number; preferred_foot?: string; club_stints?: { club_id: number; from?: string | null; to?: string | null }[] };
export type UClub = Omit<Partial<RawClub>, "id" | "name" | "short_name" | "logo_url"> & { id: number | string; name: string; short_name?: string; logo_url?: string | null; nation?: string; baseId?: number };
export type Combo = { key: string; club: UClub; era: number; eraText?: string; legend?: boolean; players: UPlayer[] };
export type UPick = { player: UPlayer; rating: number; club: UClub; era: number; eraText: string; legend: boolean };
export type Slot = { pos: string; label: string; x: number; y: number; side: number; pick: UPick | null };

/** The rating the site shows: a legend's own number, otherwise the player's rating. */
export const ratingOf = (p: UPlayer) => (p._rating !== undefined ? p._rating : playerRating(p));

const SIDE_OF = (label: string, x: number) => (/^L/.test(label) ? -1 : /^R/.test(label) ? 1 : x < 40 ? -0.5 : x > 60 ? 0.5 : 0);

export const newLineup = (formation: string): Slot[] =>
  (FORMATIONS[formation as Formation] ?? FORMATIONS["4-3-3"]).map(([pos, label, x, y]) => ({ pos, label, x, y, side: SIDE_OF(label, x), pick: null }));

const year = (d?: string | null) => (d ? Number(String(d).slice(0, 4)) : null);
export const eraLabel = (start: number) => `${start}–${String(Math.min(start + ERA_STEP - 1, new Date().getFullYear())).slice(2)}`;
export const comboEra = (combo: Combo) => combo.eraText ?? eraLabel(combo.era);

const MIN_FAME: Record<string, number> = { easy: 2.2, normal: 1.4, hard: 0.6 };
const CLUB_TIER: Record<string, number> = { easy: 1, normal: 2, hard: 3 };

const nameKey = (s: unknown) =>
  String(s ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/ø/g, "o")
    .replace(/ł/g, "l")
    .replace(/ı/g, "i")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

const names = new WeakMap<GameData, Map<string, RawPlayer[]>>();
function nameIndex(data: GameData) {
  let map = names.get(data);
  if (map) return map;
  map = new Map();
  for (const p of data.players) {
    const k = nameKey(p.name);
    if (!map.has(k)) map.set(k, []);
    map.get(k)!.push(p);
  }
  names.set(data, map);
  return map;
}

function resolveLegend(data: GameData, squad: { club?: number; nation?: string; year: number }, list: string[]) {
  const index = nameIndex(data);
  let best: RawPlayer | null = null;
  let bestScore = -Infinity;
  for (const n of list)
    for (const p of index.get(nameKey(n)) ?? []) {
      let s = 0;
      if (squad.club) s += p.club_history?.includes(squad.club) ? 4 : -10;
      if (squad.nation) s += p.nationality_code === squad.nation ? 4 : -10;
      const by = year(p.birth_date);
      if (by) s += by >= squad.year - 41 && by <= squad.year - 16 ? 2 : -6;
      if (p.photo_url) s += 0.5;
      if (s > bestScore) {
        best = p;
        bestScore = s;
      }
    }
  return bestScore >= 0 ? best : null;
}

const slug = (s: string) => nameKey(s).replace(/ /g, "-");

const ROLE_POS: Record<string, string> = { GK: "GK", CB: "DF", LB: "DF", RB: "DF", DF: "DF", MF: "MF", LM: "MF", RM: "MF", FW: "FW", ST: "FW", LW: "FW", RW: "FW" };
const ROLE_SIDE: Record<string, number> = { GK: 0, CB: 0, LB: -1, RB: 1, MF: 0, LM: -1, RM: 1, ST: 0, LW: -1, RW: 1 };

const legendsCache = new WeakMap<GameData, Combo[]>();

export function buildLegendCombos(data: GameData): Combo[] {
  const hit = legendsCache.get(data);
  if (hit) return hit;
  const out: Combo[] = [];
  for (const sq of LEGEND_SQUADS) {
    let club: UClub;
    if (sq.club) {
      const c = data.clubsById.get(sq.club);
      if (!c) continue;
      club = { ...c, id: `legend:${sq.id}`, baseId: c.id };
    } else {
      const info = data.countriesByCode.get(sq.nation!);
      const name = countryLabel(data, sq.nation!);
      club = {
        id: `legend:${sq.id}`,
        name,
        short_name: name,
        logo_url: (info as { flag_url?: string } | undefined)?.flag_url ?? `https://flagcdn.com/${sq.nation!.toLowerCase()}.svg`,
        nation: sq.nation,
      };
    }
    const players: UPlayer[] = [];
    for (const line of sq.players) {
      const [role, rating, ...rest] = line.split(" ");
      const pos = ROLE_POS[role!];
      if (!pos) continue;
      const [label, nat] = rest.join(" ").split("@");
      const list = label!.split("/");
      const found = resolveLegend(data, sq, list);
      const base: UPlayer = found ?? ({ id: `legend:${slug(list[0]!)}`, name: list[0]!, nationality_code: nat ?? sq.nation ?? null, stub: true } as unknown as UPlayer);
      players.push({ ...base, position: pos, role, _rating: Number(rating) });
    }
    if (players.length < 8) continue;
    out.push({ key: `legend:${sq.id}`, club, era: sq.year, eraText: sq.season, legend: true, players });
  }
  legendsCache.set(data, out);
  return out;
}

const combosCache = new WeakMap<GameData, Record<string, Combo[]>>();

export function buildCombos(data: GameData, difficulty = "normal"): Combo[] {
  const cached = combosCache.get(data)?.[difficulty];
  if (cached) return cached;
  const nowYear = new Date().getFullYear();
  const minFame = MIN_FAME[difficulty] ?? MIN_FAME.normal!;
  const maxTier = CLUB_TIER[difficulty] ?? 2;
  const map = new Map<string, Combo>();

  for (const p of data.players as UPlayer[]) {
    if (!p.position || !p.club_stints?.length) continue;
    if (playerFame(p) < minFame) continue;
    for (const s of p.club_stints) {
      const club = data.clubsById.get(s.club_id);
      if (!club?.logo_url || clubFameTier(club) > maxTier) continue;
      const from = year(s.from);
      const to = year(s.to) ?? (p.is_active === false ? from : nowYear);
      if (!from || !to || to < FIRST_ERA) continue;
      const first = Math.max(FIRST_ERA, from - ((from - FIRST_ERA) % ERA_STEP));
      for (let e = first; e <= to; e += ERA_STEP) {
        if (Math.min(to, e + ERA_STEP - 1) - Math.max(from, e) < 1) continue;
        const key = `${club.id}|${e}`;
        let combo = map.get(key);
        if (!combo) map.set(key, (combo = { key, club: club as UClub, era: e, players: [] }));
        if (!combo.players.includes(p)) combo.players.push(p);
      }
    }
  }

  const regular = [...map.values()].filter((c) => {
    const pos = new Set(c.players.map((p) => p.position));
    return c.players.length >= 6 && pos.size >= 3;
  });
  for (const c of regular) c.players = c.players.sort((a, b) => ratingOf(b) - ratingOf(a)).slice(0, 14);
  const combos = [...regular, ...buildLegendCombos(data)];
  combosCache.set(data, { ...(combosCache.get(data) ?? {}), [difficulty]: combos });
  return combos;
}

const openPositions = (lineup: Slot[]) => new Set(lineup.filter((s) => !s.pick).map((s) => s.pos));
const usedIds = (lineup: Slot[]) => new Set(lineup.filter((s) => s.pick).map((s) => s.pick!.player.id));

export const canPlace = (lineup: Slot[], player: UPlayer) => openPositions(lineup).has(player.position ?? "");

function pickWeighted<T>(list: T[], weight: (x: T) => number, random: () => number): T {
  let total = 0;
  for (const x of list) total += weight(x);
  let r = random() * total;
  for (const x of list) {
    r -= weight(x);
    if (r <= 0) return x;
  }
  return list[list.length - 1]!;
}

function shuffle<T>(list: T[], random: () => number): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

const fitting = (combo: Combo, lineup: Slot[]) => {
  const used = usedIds(lineup);
  const open = openPositions(lineup);
  return combo.players.filter((p) => !used.has(p.id) && open.has(p.position ?? ""));
};

function drawOptions(combo: Combo, lineup: Slot[], random: () => number) {
  const pool = fitting(combo, lineup);
  const out: UPlayer[] = [];
  const byPos = new Map<string, UPlayer[]>();
  for (const p of pool) {
    if (!byPos.has(p.position!)) byPos.set(p.position!, []);
    byPos.get(p.position!)!.push(p);
  }
  const weight = (p: UPlayer) => Math.max(1, ratingOf(p) - 60);
  for (const list of shuffle([...byPos.values()], random)) {
    if (out.length >= Math.min(2, OPTIONS)) break;
    out.push(pickWeighted(list, weight, random));
  }
  while (out.length < OPTIONS && out.length < pool.length) {
    const rest = pool.filter((p) => !out.includes(p));
    out.push(pickWeighted(rest, weight, random));
  }
  return shuffle(out, random);
}

export type Round = { combo: Combo; options: UPlayer[] };

export function spin(combos: Combo[], lineup: Slot[], random: () => number, { avoid }: { avoid?: Set<string> | string } = {}): Round | null {
  const skip = avoid instanceof Set ? avoid : new Set(avoid ? [avoid] : []);
  const scored = combos
    .filter((c) => !skip.has(c.key))
    .map((c) => ({ c, n: fitting(c, lineup).length }))
    .filter((x) => x.n > 0);
  if (!scored.length) return null;
  const need = Math.min(OPTIONS, Math.max(...scored.map((x) => x.n)));
  let list = scored.filter((x) => x.n >= Math.min(need, 3));
  if (!list.length) list = scored;
  const legends = list.filter((x) => x.c.legend);
  const regular = list.filter((x) => !x.c.legend);
  const pool = legends.length && (!regular.length || random() < LEGEND_SHARE) ? legends : regular;
  const { c: combo } = pickWeighted(pool, (x) => Math.sqrt(x.c.players.length), random);
  return { combo, options: drawOptions(combo, lineup, random) };
}

export function bestSlot(lineup: Slot[], player: UPlayer) {
  const roleSide = player.role ? ROLE_SIDE[player.role] : undefined;
  const foot = player.preferred_foot === "left" ? -1 : player.preferred_foot === "right" ? 1 : 0;
  const h = player.height_cm ?? 0;
  const wide = player.position === "DF" && h ? (h <= 180 ? 2.5 : h >= 185 ? -1 : 0) : 0;
  let best = -1;
  let bestScore = -Infinity;
  lineup.forEach((s, i) => {
    if (s.pick || s.pos !== player.position) return;
    let score;
    if (roleSide !== undefined) score = -Math.abs(s.side - roleSide) * 3;
    else {
      score = -Math.abs(s.side) * 2 + (s.side ? wide : 0);
      if (foot && s.side) score += Math.sign(s.side) === foot ? 1.5 : -0.5;
    }
    if (score > bestScore) {
      best = i;
      bestScore = score;
    }
  });
  return best;
}

export function place(lineup: Slot[], player: UPlayer, combo: Combo, slotIndex: number | null = null): Slot[] {
  const idx = slotIndex ?? bestSlot(lineup, player);
  if (idx < 0 || lineup[idx]!.pick || lineup[idx]!.pos !== player.position) return lineup;
  const next = [...lineup];
  next[idx] = { ...next[idx]!, pick: { player, rating: ratingOf(player), club: combo.club, era: combo.era, eraText: comboEra(combo), legend: Boolean(combo.legend) } };
  return next;
}

export function swapSlots(lineup: Slot[], a: number, b: number): Slot[] {
  if (a === b || lineup[a]?.pos !== lineup[b]?.pos) return lineup;
  const next = [...lineup];
  next[a] = { ...lineup[a]!, pick: lineup[b]!.pick };
  next[b] = { ...lineup[b]!, pick: lineup[a]!.pick };
  return next;
}

export const isComplete = (lineup: Slot[]) => lineup.every((s) => s.pick);

export function teamScore(lineup: Slot[]) {
  const picks = lineup.filter((s) => s.pick).map((s) => s.pick!);
  if (!picks.length) return { overall: 0, avg: 0, chem: 0, links: [] as { a: UPick; b: UPick; type: string }[] };
  const avg = picks.reduce((s, p) => s + p.rating, 0) / picks.length;
  const links: { a: UPick; b: UPick; type: string }[] = [];
  let chem = 0;
  for (let i = 0; i < picks.length; i++)
    for (let j = i + 1; j < picks.length; j++) {
      const a = picks[i]!;
      const b = picks[j]!;
      if (a.club.id === b.club.id && a.era === b.era) {
        chem += 0.75;
        links.push({ a, b, type: "club" });
      } else if (a.player.nationality_code && a.player.nationality_code === b.player.nationality_code) {
        chem += 0.25;
        links.push({ a, b, type: "country" });
      }
    }
  chem = Math.round(Math.min(5, chem) * 10) / 10;
  return { overall: Math.min(99, Math.round(avg + chem)), avg: Math.round(avg * 10) / 10, chem, links };
}

export function verdict(overall: number) {
  if (overall >= 90) return "Əfsanəvi komanda!";
  if (overall >= 86) return "Dünya klassı";
  if (overall >= 82) return "Çempionlar Liqası səviyyəsi";
  if (overall >= 78) return "Güclü komanda";
  return "Yaxşı başlanğıc — yenə cəhd et";
}
