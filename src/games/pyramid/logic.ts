/**
 * Piramida, the site's rules (futgrid_app/src/lib/games/pyramid.js): 5, 4, 3, 2, 1 players, each
 * level two conditions. The levels are game-core's buildPyramid, the code the server checks a
 * ranked pyramid with. No React Native imports, so `npm test` runs it on plain Node.
 */

export {
  PYRAMID_PENALTY as PENALTY,
  PYRAMID_STEPS as STEPS,
  buildPyramid,
  examplesForLevel,
  fits,
  type PyramidLevel,
} from "../../core";

export type Difficulty = "easy" | "normal" | "hard";

export const DIFFICULTIES: { key: Difficulty; label: string; sub: string }[] = [
  { key: "easy", label: "Asan", sub: "ən məşhur klublar" },
  { key: "normal", label: "Normal", sub: "tanınmış klublar" },
  { key: "hard", label: "Çətin", sub: "bütün klublar" },
];

export const TIMES = [30, 45, 60].map((n) => ({ key: n, label: `${n} san.`, sub: "hər səviyyəyə" }));
