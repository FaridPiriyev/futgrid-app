import { playerRating, type GameData, type RawPlayer } from "../../core";
import { pickClue, type Clue } from "./clues";

/**
 * Açıq Artırma, as on the site (lib/games/auction.js): two teams, 20 ₼ each (money is counted in
 * halves: 40), 5 players each. A lot opens, the opener bids at least 1 ₼, the other raises or
 * passes; the timer restarts on every bid. At the end every player gets a rating, plus chemistry.
 */

export const POS_ORDER = ["GK", "DF", "MF", "FW"] as const;
export type Pos = (typeof POS_ORDER)[number];
export const TEAM_SIZE = 5;
export const ANY = "ANY";
export type SlotPos = Pos | typeof ANY;
export type Formation = Partial<Record<SlotPos, number>>;
export const DEFAULT_FORMATION: Formation = { GK: 1, DF: 1, MF: 1, FW: 2 };
export const FREE_FORMATION: Formation = { ANY: TEAM_SIZE };

export const isFree = (f?: Formation | null) => Number(f?.ANY) === TEAM_SIZE;
export const formationTotal = (f?: Formation | null) =>
  isFree(f) ? TEAM_SIZE : POS_ORDER.reduce((s, pos) => s + Math.max(0, Number(f?.[pos]) || 0), 0);
export const validFormation = (f?: Formation | null) => formationTotal(f) === TEAM_SIZE;
export const formationSlots = (f?: Formation | null): SlotPos[] =>
  isFree(f)
    ? Array<SlotPos>(TEAM_SIZE).fill(ANY)
    : POS_ORDER.flatMap((pos) => Array<SlotPos>(Math.max(0, Number((validFormation(f) ? f : DEFAULT_FORMATION)![pos]) || 0)).fill(pos));

type Slot = { pos: SlotPos; pick: Pick | null };
const fits = (slot: Slot, pos: Pos) => slot.pos === pos || slot.pos === ANY;

const LINE_Y: Record<string, number> = { GK: 86, DF: 64, MF: 41, FW: 16 };
export function pitchSpots(positions: string[]): [number, number][] {
  const total: Record<string, number> = {};
  for (const pos of positions) total[pos] = (total[pos] ?? 0) + 1;
  const seen: Record<string, number> = {};
  return positions.map((pos) => {
    const n = total[pos]!;
    const i = (seen[pos] = (seen[pos] ?? -1) + 1);
    const x = ((i + 1) / (n + 1)) * 100;
    const stagger = n >= 4 ? (i % 2 ? 7 : -6) : 0;
    return [x, Math.max(8, Math.min(90, (LINE_Y[pos] ?? 41) + stagger))];
  });
}

export const BUDGET = 40;
export const MIN_BID = 2;
export const MAX_LOTS = 30;
export const SOLD_MS = 1700;
/** Automatic sales: the card is shown alone for this long before the "Avtomatik" stamp lands. */
export const AUTO_REVEAL_MS = 1300;
export const SIDE_KEYS = ["A", "B"] as const;
export type Side = (typeof SIDE_KEYS)[number];

export type Tier = { min: number; key: "star" | "good" | "base"; label: string; start: number };
export const TIERS: Tier[] = [
  { min: 89, key: "star", label: "Ulduz", start: 4 },
  { min: 85, key: "good", label: "Yaxşı", start: 2 },
  { min: 0, key: "base", label: "Adi", start: 1 },
];

const POOL_SIZES: Record<string, Record<Pos, number>> = {
  stars: { GK: 30, DF: 70, MF: 70, FW: 80 },
  wide: { GK: 120, DF: 300, MF: 300, FW: 320 },
};

export const money = (halves: number) => {
  const v = halves / 2;
  return `${Number.isInteger(v) ? v : v.toFixed(1)} ₼`;
};

export const tierOf = (rating: number) => TIERS.find((t) => rating >= t.min)!;

export type Pool = Record<Pos, RawPlayer[]> & { mystery?: GameData };

export function buildPool(data: GameData, key: string, { mystery = false } = {}): Pool {
  const sizes = POOL_SIZES[key] ?? POOL_SIZES.stars!;
  const by: Pool = { GK: [], DF: [], MF: [], FW: [] };
  for (const p of data.players) {
    const pos = p.position as Pos;
    if (p.is_active === false || !by[pos]) continue;
    if (!((p.market_value?.amount_eur ?? 0) > 0)) continue;
    by[pos].push(p);
  }
  for (const pos of POS_ORDER)
    by[pos] = by[pos]
      .sort((a, b) => playerRating(b) - playerRating(a) || (b.market_value?.amount_eur ?? 0) - (a.market_value?.amount_eur ?? 0))
      .slice(0, sizes[pos]);
  if (mystery) Object.defineProperty(by, "mystery", { value: data, enumerable: false });
  return by;
}

export type Pick = { player: RawPlayer; rating: number; price: number; auto?: boolean; gift?: boolean; decided?: boolean };
export type Team = { money: number; slots: Slot[] };
export type Lot = {
  player: RawPlayer;
  pos: Pos;
  rating: number;
  tier: Tier;
  start: number;
  clue?: Clue;
  expected?: number;
  id: string;
  price: number;
  leader: Side | null;
  opener: Side;
  decider: Side | null;
  passed: Record<Side, boolean>;
  history: { side: Side; amount: number; auto?: boolean }[];
};
export type Outcome = { winner: Side | null; price?: number; auto?: boolean; gift?: boolean; decided?: boolean };
export type LogEntry = { player: RawPlayer; winner: Side | null; price: number; auto?: boolean; gift?: boolean; decided?: boolean };
export type State = {
  teams: Record<Side, Team>;
  used: Set<number>;
  lotNo: number;
  lot: Lot | null;
  phase: "bid" | "sold" | "decide" | "done";
  outcome: Outcome | null;
  deadline: number;
  soldAt?: number;
  nextOpener?: Side;
  log: LogEntry[];
};

export const newTeam = (formation: Formation): Team => ({
  money: BUDGET,
  slots: formationSlots(formation).map((pos) => ({ pos, pick: null })),
});

export const openCount = (team: Team, pos?: Pos) => team.slots.filter((s) => !s.pick && (!pos || fits(s, pos))).length;

export const slotPos = (s: Slot): string => (s.pos === ANY ? s.pick?.player?.position ?? ANY : s.pos);

export const isFull = (team: Team) => openCount(team) === 0;

export function maxBid(team: Team) {
  return openCount(team) ? team.money : -1;
}

export const otherSide = (side: Side): Side => (side === "A" ? "B" : "A");

export const nextPrice = (lot: Lot) => (lot.leader ? lot.price + 1 : MIN_BID);

export function canBid(state: State, side: Side) {
  const { lot, teams, phase } = state;
  if (phase !== "bid" || !lot) return false;
  if (lot.passed[side] || lot.leader === side) return false;
  if (!lot.leader && side !== lot.opener) return false;
  const team = teams[side];
  return openCount(team, lot.pos) > 0 && maxBid(team) >= nextPrice(lot);
}

export const canPass = (state: State, side: Side) =>
  state.phase === "bid" && Boolean(state.lot?.leader) && state.lot!.leader !== side && !state.lot!.passed[side];

export function bidAmount(lot: Lot, inc: number) {
  return lot.leader ? lot.price + inc : MIN_BID * inc;
}

const fairPrice = (rating: number) => 1 + 19 * Math.max(0, (rating - 70) / 24) ** 2;

const NOISE: Record<string, [number, number]> = {
  easy: [0.55, 1.05],
  normal: [0.85, 1.15],
  hard: [0.95, 1.15],
};

export function botLimit(lot: Lot, team: Team, difficulty: string, random: () => number) {
  if (!openCount(team, lot.pos)) return 0;
  const cap = maxBid(team);
  const slotsLeft = openCount(team);
  const perSlot = team.money / slotsLeft;
  let w = fairPrice(lot.expected ?? lot.rating) * Math.min(2, Math.max(0.5, (perSlot / 8) ** 0.7));
  if (slotsLeft === 1 && difficulty !== "easy") w = Math.max(w, cap * ((lot.expected ?? lot.rating) >= 80 ? 1 : 0.7));
  const [lo, hi] = NOISE[difficulty] ?? NOISE.normal!;
  w *= lo + random() * (hi - lo);
  return Math.max(0, Math.min(cap, Math.floor(w)));
}

type LotInfo = Pick_<Lot, "player" | "pos" | "rating" | "tier" | "start" | "clue" | "expected">;
type Pick_<T, K extends keyof T> = { [P in K]: T[P] };

function pickLot(pool: Pool, teams: Record<Side, Team>, used: Set<number>, random: () => number): LotInfo | null {
  const weightsFor = (sides: readonly Side[]) => {
    const weights: Partial<Record<Pos, number>> = {};
    const FREE_W: Record<Pos, number> = { GK: 1, DF: 3, MF: 3, FW: 3 };
    for (const pos of POS_ORDER) {
      if (!sides.every((side) => openCount(teams[side], pos) > 0)) continue;
      let w = 0;
      for (const side of sides)
        for (const s of teams[side].slots) {
          if (s.pick) continue;
          if (s.pos === ANY) w += FREE_W[pos] / 10;
          else if (s.pos === pos) w += 1;
        }
      if (w > 0) weights[pos] = w;
    }
    return weights;
  };
  let weights = weightsFor(SIDE_KEYS);
  if (!Object.keys(weights).length) weights = Object.assign({}, ...SIDE_KEYS.map((side) => weightsFor([side])));
  const options = (Object.entries(weights) as [Pos, number][]).filter(([pos]) => pool[pos].some((p) => !used.has(p.id)));
  if (!options.length) return null;
  const total = options.reduce((s, [, w]) => s + w, 0);
  let r = random() * total;
  let pos = options[0]![0];
  for (const [p, w] of options) {
    r -= w;
    if (r < 0) {
      pos = p;
      break;
    }
  }
  if (pool.mystery) {
    const hit = pickClue(pool.mystery, pos, used, random);
    if (hit) {
      const rating = playerRating(hit.player);
      return { player: hit.player, pos, rating, tier: tierOf(hit.expected), start: MIN_BID, clue: hit.clue, expected: hit.expected };
    }
  }
  const free = pool[pos].filter((p) => !used.has(p.id));
  const player = free[Math.floor(random() * free.length)]!;
  const rating = playerRating(player);
  return { player, pos, rating, tier: tierOf(rating), start: MIN_BID };
}

function autofill(state: State, pool: Pool, random: () => number): State {
  const used = new Set(state.used);
  const teams = {} as Record<Side, Team>;
  const log = [...state.log];
  for (const side of SIDE_KEYS) {
    const team = state.teams[side];
    let cash = team.money;
    const slots = team.slots.map((s) => {
      if (s.pick) return s;
      const pos = (s.pos === ANY ? (["DF", "MF", "FW"] as const)[Math.floor(random() * 3)] : s.pos) as Pos;
      const free = pool[pos].filter((p) => !used.has(p.id));
      const tail = free.slice(-Math.max(3, Math.floor(free.length * 0.15)));
      const list = tail.length ? tail : free;
      const player = list[Math.floor(random() * list.length)];
      if (!player) return s;
      used.add(player.id);
      const price = cash >= 1 ? 1 : 0;
      cash -= price;
      log.push({ player, winner: side, price, auto: true });
      return { ...s, pick: { player, rating: playerRating(player), price, auto: true } };
    });
    teams[side] = { money: cash, slots };
  }
  return { ...state, teams, used, log, lot: null, phase: "done" };
}

export function openLot(state: State, pool: Pool, random: () => number, now: number, timerMs: number): State {
  if (SIDE_KEYS.every((s) => isFull(state.teams[s]))) return { ...state, lot: null, phase: "done" };
  const info = state.lotNo < MAX_LOTS ? pickLot(pool, state.teams, state.used, random) : null;
  if (!info) return autofill(state, pool, random);
  const used = new Set(state.used);
  used.add(info.player.id);
  const takers = SIDE_KEYS.filter((side) => openCount(state.teams[side], info.pos) > 0);
  const turn = state.nextOpener ?? "A";
  const opener = takers.includes(turn) ? turn : takers[0]!;
  const lot: Lot = {
    ...info,
    id: `${state.lotNo + 1}-${info.player.id}`,
    price: 0,
    leader: null,
    opener,
    decider: null,
    passed: { A: false, B: false },
    history: [],
  };
  const next: State = {
    ...state,
    used,
    lotNo: state.lotNo + 1,
    nextOpener: otherSide(turn),
    phase: "bid",
    outcome: null,
    deadline: now + timerMs,
    lot,
  };
  if (takers.length === 1) return assign(next, opener, Math.min(MIN_BID, state.teams[opener].money), now, { auto: true });
  if (state.teams[opener].money < MIN_BID) return openWith(next, opener, state.teams[opener].money, now, timerMs);
  return next;
}

function openWith(state: State, side: Side, amount: number, now: number, timerMs: number): State {
  const lot = state.lot!;
  return {
    ...state,
    deadline: now + timerMs,
    lot: { ...lot, price: amount, leader: side, history: [{ side, amount, auto: true }, ...lot.history] },
  };
}

export function newGame(pool: Pool, random: () => number, now: number, timerMs: number, formation: Formation): State {
  return openLot(
    { teams: { A: newTeam(formation), B: newTeam(formation) }, used: new Set(), lotNo: 0, lot: null, phase: "bid", outcome: null, deadline: 0, log: [] },
    pool,
    random,
    now,
    timerMs,
  );
}

export function placeBid(state: State, side: Side, inc: number, now: number, timerMs: number): State {
  if (!canBid(state, side)) return state;
  return placeBidExact(state, side, bidAmount(state.lot!, inc), now, timerMs);
}

export function placeBidExact(state: State, side: Side, amount: number, now: number, timerMs: number): State {
  if (!canBid(state, side)) return state;
  const lot = state.lot!;
  amount = Math.round(amount);
  if (amount < nextPrice(lot) || amount > maxBid(state.teams[side])) return state;
  return {
    ...state,
    deadline: now + timerMs,
    lot: { ...lot, price: amount, leader: side, history: [{ side, amount }, ...lot.history] },
  };
}

export function passLot(state: State, side: Side): State {
  if (!canPass(state, side)) return state;
  const lot = state.lot!;
  return { ...state, lot: { ...lot, passed: { ...lot.passed, [side]: true } } };
}

function assign(state: State, winner: Side, price: number, now: number, extra: Partial<Pick> = {}): State {
  const lot = state.lot!;
  const team = state.teams[winner];
  let placed = false;
  const slots = team.slots.map((s) => {
    if (placed || s.pick || !fits(s, lot.pos)) return s;
    placed = true;
    return { ...s, pick: { player: lot.player, rating: lot.rating, price, ...extra } };
  });
  return {
    ...state,
    teams: { ...state.teams, [winner]: { money: team.money - price, slots } },
    phase: "sold",
    soldAt: now,
    outcome: { winner, price, ...extra },
    log: [...state.log, { player: lot.player, winner, price, ...extra }],
  };
}

function close(state: State, now: number): State {
  const lot = state.lot!;
  const log = [...state.log];
  if (!lot.leader) {
    log.push({ player: lot.player, winner: null, price: 0 });
    return { ...state, phase: "sold", soldAt: now, outcome: { winner: null }, log };
  }
  const team = state.teams[lot.leader];
  let placed = false;
  const slots = team.slots.map((s) => {
    if (placed || s.pick || !fits(s, lot.pos)) return s;
    placed = true;
    return { ...s, pick: { player: lot.player, rating: lot.rating, price: lot.price } };
  });
  log.push({ player: lot.player, winner: lot.leader, price: lot.price });
  return {
    ...state,
    teams: { ...state.teams, [lot.leader]: { money: team.money - lot.price, slots } },
    phase: "sold",
    soldAt: now,
    outcome: { winner: lot.leader, price: lot.price },
    log,
  };
}

export function tick(state: State, pool: Pool, random: () => number, now: number, timerMs: number): State {
  if (state.phase === "sold") {
    const hold = state.outcome?.auto ? SOLD_MS + AUTO_REVEAL_MS : SOLD_MS;
    return now - (state.soldAt ?? 0) >= hold ? openLot(state, pool, random, now, timerMs) : state;
  }
  if (state.phase === "decide") return state;
  if (state.phase !== "bid" || !state.lot) return state;
  const lot = state.lot;
  if (!lot.leader) {
    if (now < state.deadline) return state;
    const cash = state.teams[lot.opener].money;
    return openWith(state, lot.opener, Math.min(MIN_BID, cash), now, timerMs);
  }
  const others = SIDE_KEYS.filter((s) => canBid(state, s));
  if (!others.length || now >= state.deadline) return close(state, now);
  return state;
}

/** Chemistry points per pair of players (must match the server's duel auction). */
export const CHEM = { club: 3, country: 3, league: 1, cap: 20 };

export type ChemGroup = { type: "club" | "country" | "league"; key: string | number; label: string | null; players: RawPlayer[]; pts: number };

/**
 * Team score = sum of ratings + chemistry. Every pair of players earns: same club +3, same
 * country +3, same league (different club) +1. Chemistry is capped at +20.
 */
export function teamStrength(team: Team, data: GameData) {
  const picks = team.slots.map((s) => s.pick).filter((p): p is Pick => Boolean(p));
  const ratings = picks.reduce((s, p) => s + p.rating, 0);
  const leagueOf = (p: RawPlayer) => (p.current_club_id ? data.clubsById.get(p.current_club_id)?.league ?? null : null);
  const groups = new Map<string, { type: ChemGroup["type"]; key: string | number; label: string | null; players: Map<number, RawPlayer>; pts: number }>();
  const perPlayer = new Map<number, number>();
  let raw = 0;
  let links = 0;
  const add = (type: ChemGroup["type"], key: string | number, label: string | null, a: RawPlayer, b: RawPlayer, pts: number) => {
    links++;
    raw += pts;
    perPlayer.set(a.id, (perPlayer.get(a.id) ?? 0) + pts);
    perPlayer.set(b.id, (perPlayer.get(b.id) ?? 0) + pts);
    const id = `${type}:${key}`;
    if (!groups.has(id)) groups.set(id, { type, key, label, players: new Map(), pts: 0 });
    const g = groups.get(id)!;
    g.players.set(a.id, a);
    g.players.set(b.id, b);
    g.pts += pts;
  };
  for (let i = 0; i < picks.length; i++)
    for (let j = i + 1; j < picks.length; j++) {
      const a = picks[i]!.player;
      const b = picks[j]!.player;
      if (a.current_club_id && a.current_club_id === b.current_club_id) add("club", a.current_club_id, null, a, b, CHEM.club);
      else {
        const la = leagueOf(a);
        if (la && la === leagueOf(b)) add("league", String(la), String(la), a, b, CHEM.league);
      }
      if (a.nationality_code && a.nationality_code === b.nationality_code) add("country", a.nationality_code, null, a, b, CHEM.country);
    }
  const chem = Math.min(CHEM.cap, raw);
  const spent = picks.reduce((s, p) => s + p.price, 0);
  return {
    ratings,
    chem,
    chemRaw: raw,
    total: ratings + chem,
    links,
    groups: [...groups.values()].map((g) => ({ ...g, players: [...g.players.values()] }) as ChemGroup).sort((x, y) => y.pts - x.pts),
    perPlayer,
    spent,
  };
}
