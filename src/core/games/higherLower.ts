// Copied from futgrid/packages/game-core by scripts/sync-core.mjs. Do not edit here.
import { byFame } from "../fame";
import type { Answer, GameData, Puzzle, RawPlayer, ScoreBreakdown } from "../types";
import type { Random } from "../random";

export const HL_POOL_SIZE = { easy: 200, normal: 450, hard: 5000 } as const;
export const HL_ROUNDS = 20;

const valueOf = (player: RawPlayer): number | undefined =>
  player.is_active !== false ? player.market_value?.amount_eur : undefined;

export function buildPool(data: GameData, difficulty: string): RawPlayer[] {
  const size = HL_POOL_SIZE[difficulty as keyof typeof HL_POOL_SIZE] ?? HL_POOL_SIZE.normal;
  return data.players
    .filter((player) => (valueOf(player) ?? 0) > 0)
    .sort(byFame)
    .slice(0, size);
}

const band = (streak: number): number => {
  if (streak < 4) return 4;
  if (streak < 10) return 2.5;
  if (streak < 18) return 1.8;
  return 1.4;
};

export function pickChallenger(
  pool: RawPlayer[],
  a: RawPlayer,
  streak: number,
  recent: Set<number>,
  random: Random,
): RawPlayer | null {
  const va = valueOf(a) ?? 0;
  const k = band(streak);
  let fallback: RawPlayer | null = null;
  for (let attempt = 0; attempt < 120; attempt++) {
    const b = pool[Math.floor(random() * pool.length)];
    if (!b || b.id === a.id || recent.has(b.id)) continue;
    const vb = valueOf(b) ?? 0;
    fallback ??= b;
    if (vb === va && attempt < 100) continue;
    const ratio = Math.max(va, vb) / Math.max(1, Math.min(va, vb));
    if (ratio <= k) return b;
  }
  return fallback ?? pool.find((player) => player.id !== a.id) ?? null;
}

/**
 * The site's own dealing (settings.v = 2): famous and expensive players come up more often and two
 * players with the same value never meet. Keep in step with futgrid_app/src/lib/games/higherLower.js:
 * the site deals the cards itself from the session seed and the server checks the same cards.
 */
const V2_MIN_VALUE = { easy: 20e6, normal: 8e6, hard: 1e6 } as const;
const V2_TOP_BY_VALUE = { easy: 250, normal: 400, hard: 800 } as const;

function buildPoolV2(data: GameData, difficulty: string): RawPlayer[] {
  const level = (difficulty in HL_POOL_SIZE ? difficulty : "normal") as keyof typeof HL_POOL_SIZE;
  const key = `_hl2_${level}`;
  if (data[key]) return data[key] as RawPlayer[];
  const size = HL_POOL_SIZE[level];
  const value = (player: RawPlayer) => valueOf(player) ?? 0;
  const valued = data.players.filter((player) => value(player) > 0);
  const famous = valued
    .filter((player) => value(player) >= V2_MIN_VALUE[level])
    .sort(byFame)
    .slice(0, size);
  const rich = [...valued].sort((a, b) => value(b) - value(a)).slice(0, V2_TOP_BY_VALUE[level]);
  const pool = [...new Set([...famous, ...rich])];
  data[key] = pool.length >= 2 ? pool : valued.sort(byFame).slice(0, size);
  return data[key] as RawPlayer[];
}

const weightOf = (player: RawPlayer): number => Math.pow(Math.max(1, (valueOf(player) ?? 0) / 1e6), 0.7);

function weightedPick(list: RawPlayer[], random: Random): RawPlayer | null {
  let total = 0;
  for (const player of list) total += weightOf(player);
  let rest = random() * total;
  for (const player of list) {
    rest -= weightOf(player);
    if (rest <= 0) return player;
  }
  return list[list.length - 1] ?? null;
}

function pickChallengerV2(
  pool: RawPlayer[],
  a: RawPlayer,
  streak: number,
  recent: Set<number>,
  random: Random,
): RawPlayer | null {
  const va = valueOf(a) ?? 0;
  const k = va < 15e6 ? Math.max(band(streak), 8) : band(streak);
  const fresh = pool.filter((b) => b.id !== a.id && !recent.has(b.id));
  const close = fresh.filter((b) => {
    const vb = valueOf(b) ?? 0;
    return vb !== va && Math.max(va, vb) / Math.max(1, Math.min(va, vb)) <= k;
  });
  if (close.length) return weightedPick(close, random);
  return fresh.length ? weightedPick(fresh, random) : (pool.find((b) => b.id !== a.id) ?? null);
}

function dealV2(data: GameData, difficulty: string, rounds: number, random: Random): HLRound[] {
  const pool = buildPoolV2(data, difficulty);
  if (pool.length < 2) return [];
  const sequence: HLRound[] = [];
  let a = weightedPick(pool, random);
  let recent: number[] = [];
  for (let index = 0; index < rounds && a; index++) {
    if (index > 0) recent = [...recent, a.id].slice(-40);
    const b = pickChallengerV2(pool, a, index, new Set(recent), random);
    if (!b) break;
    if (index === 0) recent = [a.id];
    recent = [...recent, b.id];
    sequence.push({ aId: a.id, bId: b.id, aValue: valueOf(a) ?? 0, bValue: valueOf(b) ?? 0 });
    a = b;
  }
  return sequence;
}

export interface HLRound {
  aId: number;
  bId: number;
  aValue: number;
  bValue: number;
}

export function buildHigherLowerPuzzle(
  seed: number,
  settings: Record<string, unknown>,
  data: GameData,
  random: Random,
): Puzzle {
  const difficulty = String(settings.difficulty ?? "normal");
  const rounds = Math.max(1, Math.min(50, Number(settings.rounds ?? HL_ROUNDS)));
  if (Number(settings.v) === 2) {
    const sequence = dealV2(data, difficulty, rounds, random);
    if (!sequence.length) throw new Error("HIGHER_LOWER_POOL_UNAVAILABLE");
    return {
      game: "higherLower",
      seed,
      settings: settings as Puzzle["settings"],
      difficulty,
      rounds: sequence.length,
      sequence,
    };
  }
  const pool = buildPool(data, difficulty);
  if (pool.length < 2) throw new Error("HIGHER_LOWER_POOL_UNAVAILABLE");
  const first = pool[Math.floor(random() * Math.min(pool.length, 400))];
  if (!first) throw new Error("HIGHER_LOWER_POOL_UNAVAILABLE");
  const sequence: HLRound[] = [];
  const recent = new Set<number>();
  let current = first;
  let streak = 0;
  for (let index = 0; index < rounds; index++) {
    const challenger = pickChallenger(pool, current, streak, recent, random);
    if (!challenger) break;
    const aValue = valueOf(current) ?? 0;
    const bValue = valueOf(challenger) ?? 0;
    sequence.push({
      aId: current.id,
      bId: challenger.id,
      aValue,
      bValue,
    });
    recent.add(current.id);
    recent.add(challenger.id);
    current = challenger;
    streak++;
  }
  if (!sequence.length) throw new Error("HIGHER_LOWER_POOL_UNAVAILABLE");
  return {
    game: "higherLower",
    seed,
    settings: settings as Puzzle["settings"],
    difficulty,
    rounds: sequence.length,
    sequence,
  };
}

export function verifyHigherLowerAnswer(puzzle: Puzzle, answer: Answer): boolean {
  const sequence = puzzle.sequence as HLRound[];
  const round = sequence[Number(answer.round ?? 0)];
  if (!round) return false;
  if (answer.direction !== "up" && answer.direction !== "down") return false;
  if (round.aValue === round.bValue) return true;
  return answer.direction === "up" ? round.bValue > round.aValue : round.bValue < round.aValue;
}

export function scoreHigherLower(puzzle: Puzzle, answers: Answer[]): ScoreBreakdown {
  const sequence = puzzle.sequence as HLRound[];
  let streak = 0;
  let correct = 0;
  let wrong = 0;
  const seen = new Set<number>();
  for (const answer of answers) {
    const round = Number(answer.round ?? 0);
    if (seen.has(round)) continue;
    seen.add(round);
    if (!verifyHigherLowerAnswer(puzzle, answer)) {
      wrong++;
      break;
    }
    correct++;
    streak++;
  }
  const ratio = Math.min(streak / 20, 1);
  return {
    game: "higherLower",
    correct,
    wrong,
    total: sequence.length,
    ratio,
    score: Math.round(ratio * 1000) / 1000,
    details: { streak },
  };
}
