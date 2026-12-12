import { getPref, setPref } from "./prefs";
import { dayKey } from "./streak";

export { bestStreakOf, dayKey, streakOf } from "./streak";

/**
 * Local play activity, kept on the phone only (no server): which games were opened, on which
 * days. It feeds the "Statistika" card on the Hesab tab, for guests too.
 * "Opened" means the game screen was visited, not that a round was won.
 */

const KEY = "activity:v1";

export type Activity = {
  /** Times each game screen was opened. */
  opens: Record<string, number>;
  /** Days (YYYY-MM-DD, local) with at least one game opened, newest last, at most 400. */
  days: string[];
  /** Last opened games, newest first, at most 6. */
  recent: string[];
};

const EMPTY: Activity = { opens: {}, days: [], recent: [] };

export function readActivity(): Activity {
  const saved = getPref<Partial<Activity>>(KEY, {});
  return {
    opens: saved.opens ?? EMPTY.opens,
    days: Array.isArray(saved.days) ? saved.days : [],
    recent: Array.isArray(saved.recent) ? saved.recent : [],
  };
}

/** Called once when a game screen opens. */
export function recordOpen(game: string, now = new Date()) {
  const a = readActivity();
  const today = dayKey(now);
  const days = a.days[a.days.length - 1] === today ? a.days : [...a.days, today].slice(-400);
  setPref(KEY, {
    opens: { ...a.opens, [game]: (a.opens[game] ?? 0) + 1 },
    days,
    recent: [game, ...a.recent.filter((g) => g !== game)].slice(0, 6),
  } satisfies Activity);
}
