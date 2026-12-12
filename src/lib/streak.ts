/** Day keys and streaks: pure helpers, no storage. */

export function dayKey(date = new Date()): string {
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${m}-${d}`;
}

/** Consecutive days up to today (or up to yesterday, if today has no game yet). */
export function streakOf(days: string[], now = new Date()): number {
  if (days.length === 0) return 0;
  const set = new Set(days);
  const cursor = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (!set.has(dayKey(cursor))) cursor.setDate(cursor.getDate() - 1);
  let n = 0;
  while (set.has(dayKey(cursor))) {
    n += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return n;
}

/** Longest run of consecutive days ever. */
export function bestStreakOf(days: string[]): number {
  let best = 0;
  let run = 0;
  let prev: Date | null = null;
  for (const key of [...new Set(days)].sort()) {
    const [y, m, d] = key.split("-").map(Number);
    const date = new Date(y, m - 1, d);
    if (prev) {
      const next = new Date(prev);
      next.setDate(next.getDate() + 1);
      run = dayKey(next) === key ? run + 1 : 1;
    } else run = 1;
    best = Math.max(best, run);
    prev = date;
  }
  return best;
}
