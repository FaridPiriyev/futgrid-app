// Copied from futgrid/packages/game-core by scripts/sync-core.mjs. Do not edit here.
import { datasetForEra } from "../data";
import { isCommon, randomPair, type Entity } from "../categories";
import type { Answer, GameData, Puzzle, ScoreBreakdown } from "../types";
import type { Random } from "../random";

export interface OrtaPair {
  key: string;
  a: Entity;
  b: Entity;
  answers: number;
}

export function buildOrtaPuzzle(
  seed: number,
  settings: Record<string, unknown>,
  data: GameData,
  random: Random,
): Puzzle {
  const rounds = Math.max(1, Math.min(20, Number(settings.rounds ?? 10)));
  const difficulty = String(settings.difficulty ?? "normal");
  // The site deals cards from active players only unless "Bütün zamanlar" is chosen. Without the
  // setting (the mobile app) the pairs come from all players.
  const players = datasetForEra(data, settings.era);
  const avoid = new Set<string>();
  const pairs: OrtaPair[] = [];
  for (let index = 0; index < rounds; index++) {
    const pair = randomPair(players, { difficulty, random, avoid });
    if (!pair) break;
    avoid.add(pair.key);
    pairs.push(pair);
  }
  if (!pairs.length) throw new Error("ORTA_PAIR_UNAVAILABLE");
  return {
    game: "orta",
    seed,
    settings: settings as Puzzle["settings"],
    pairs,
    rounds: pairs.length,
  };
}

export function verifyOrtaAnswer(puzzle: Puzzle, answer: Answer): boolean {
  const pairs = puzzle.pairs as OrtaPair[];
  const pair = pairs[Number(answer.round ?? 0)];
  if (!pair) return false;
  const player = (puzzle as unknown as { player?: unknown }).player;
  if (player) return isCommon(pair.a, pair.b, player as never);
  const playerId = Number(answer.playerId);
  return (
    pair.a.ids.has(playerId) &&
    pair.b.ids.has(playerId)
  );
}

export function scoreOrta(puzzle: Puzzle, answers: Answer[]): ScoreBreakdown {
  const rounds = Number(puzzle.rounds ?? 0);
  const solved = new Set<number>();
  let wrong = 0;
  for (const answer of answers) {
    if (answer.playerId === undefined) continue;
    const round = Number(answer.round ?? 0);
    if (solved.has(round)) continue;
    if (verifyOrtaAnswer(puzzle, answer)) solved.add(round);
    else wrong++;
  }
  // Share of questions solved. A wrong try never takes points away.
  const correct = solved.size;
  const ratio = rounds ? correct / rounds : 0;
  return {
    game: "orta",
    correct,
    wrong,
    total: rounds,
    ratio,
    score: Math.round(Math.min(1, ratio) * 1000) / 1000,
  };
}
