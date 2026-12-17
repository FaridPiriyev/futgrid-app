/** What the server says about the rating after a solo game (backend ratings/outcomes.ts). */
export type SoloRating = {
  delta: number;
  after: number;
  overallAfter: number;
  overallDelta: number;
  /** Answers left over towards the next +1 / −1; they count in the next game of the same level. */
  right: number;
  wrong: number;
  needRight: number;
  needWrong: number;
};

/** "+1" / "−2" */
export const signed = (delta: number) => `${delta > 0 ? "+" : "−"}${Math.abs(delta)}`;

/** Shown when the rating did not move. */
export const leftoverText = (r: SoloRating) =>
  `Reytinq dəyişmədi. Yığılan: düz ${r.right}/${r.needRight} (+1), səhv ${r.wrong}/${r.needWrong} (−1).`;

/** Keep in step with the server: SOLO_RULES in backend/src/modules/ratings/outcomes.ts. */
export const SOLO_RULES = {
  easy: { right: 5, wrong: 2 },
  normal: { right: 3, wrong: 3 },
  hard: { right: 2, wrong: 4 },
} as const;

/** "Reytinq: hər 3 düz cavab +1, hər 3 səhv −1" */
export const ruleText = (difficulty: keyof typeof SOLO_RULES) =>
  `Reytinq: hər ${SOLO_RULES[difficulty].right} düz cavab +1, hər ${SOLO_RULES[difficulty].wrong} səhv −1`;
