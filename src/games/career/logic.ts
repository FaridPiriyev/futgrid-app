import type { GameData, RawClub, RawPlayer } from "../../core";

/**
 * Karyera yolu and Klubları sırala: the shared career rules, copied from the site
 * (futgrid_app/src/lib/games/career.js, clubOrder.js). Which players come up and how a guess is
 * checked are game-core's (careerPool, pickRounds, pathKey…), the same code the server checks a
 * ranked game with. This file adds what only the screens need: the years under each club.
 * No React Native imports, so `npm test` runs it on plain Node.
 */

export {
  CAREER_MAX_WRONG as MAX_WRONG,
  CAREER_ROUNDS,
  CLUB_ORDER_ROUNDS,
  careerPool,
  orderPool,
  pathIds,
  pathKey,
  pickOrderPlayers,
  pickRounds,
  roundPoints,
} from "../../core";

export type Difficulty = "easy" | "normal" | "hard";

/** Same labels as the site's settings. */
export const DIFFICULTIES: { key: Difficulty; label: string; sub: string }[] = [
  { key: "easy", label: "Asan", sub: "ən məşhurlar" },
  { key: "normal", label: "Normal", sub: "tanınmışlar" },
  { key: "hard", label: "Çətin", sub: "hamısı" },
];

export type PathStep = { club: RawClub; years: string | null };

const year = (d: unknown) => (typeof d === "string" && /^\d{4}/.test(d) ? d.slice(0, 4) : null);
const time = (d: string | null | undefined) => (d ? Date.parse(d) : NaN);

type Run = { club_id: number; from: string | undefined; to: string | null };

function stintRuns(p: RawPlayer): Run[] {
  const list = (p.club_stints ?? [])
    .filter((s) => s.club_id != null && !Number.isNaN(time(s.from)))
    .sort((a, b) => time(a.from) - time(b.from));
  const runs: Run[] = [];
  for (const s of list) {
    const last = runs[runs.length - 1];
    if (last && last.club_id === s.club_id) last.to = s.to ?? null;
    else runs.push({ club_id: s.club_id, from: s.from, to: s.to ?? null });
  }
  return runs;
}

/** Matches the club order (club_history) to the dated stints, longest common subsequence. */
function alignYears(ids: number[], runs: Run[]): ({ from: string | undefined; to: string | null } | null)[] {
  const n = ids.length;
  const m = runs.length;
  const suf = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--)
    for (let j = m - 1; j >= 0; j--)
      suf[i]![j] = ids[i] === runs[j]!.club_id ? 1 + suf[i + 1]![j + 1]! : Math.max(suf[i + 1]![j]!, suf[i]![j + 1]!);
  const match = new Array<number>(n).fill(-1);
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (ids[i] === runs[j]!.club_id && suf[i]![j] === 1 + suf[i + 1]![j + 1]!) match[i++] = j++;
    else if (suf[i]![j + 1]! >= suf[i + 1]![j]!) j++;
    else i++;
  }
  return match.map((a, k) => {
    if (a < 0) return null;
    const next = match.slice(k + 1).find((x) => x >= 0) ?? m;
    let to = runs[a]!.to;
    for (let b = a + 1; b < next; b++) if (runs[b]!.club_id === runs[a]!.club_id) to = runs[b]!.to;
    return { from: runs[a]!.from, to };
  });
}

/** The clubs in career order with "2004–2021" under each (the site's careerPath). */
export function careerPath(data: GameData, p: RawPlayer): PathStep[] {
  const ids: number[] = [];
  for (const id of p.club_history ?? []) {
    if (!data.clubsById.has(id)) continue;
    if (ids[ids.length - 1] !== id) ids.push(id);
  }
  const spans = alignYears(ids, stintRuns(p));
  spans.forEach((s, k) => {
    if (!s || year(s.to)) return;
    const next = spans.slice(k + 1).find(Boolean);
    if (next) s.to = next.from ?? null;
  });
  return ids.map((id, k) => {
    const s = spans[k];
    const from = year(s?.from);
    const to = s ? (year(s.to) ?? (p.is_active === false ? null : "indi")) : null;
    return {
      club: data.clubsById.get(id)!,
      years: from ? `${from}${to && to !== from ? `–${to}` : ""}` : null,
    };
  });
}

// ---- Karyera yolu hints -----------------------------------------------------------------------
/** "24.06.1987" (only the year when the day is unknown). */
export function birthDate(d: string | undefined): string {
  if (!d) return "—";
  const [y, m, day] = d.split("-");
  return day && m ? `${day}.${m}.${y}` : (y ?? "—");
}

/** "L. M." for Lionel Messi. */
export const initialsOf = (name: string): string =>
  name
    .trim()
    .split(/\s+/)
    .map((w) => `${w[0]?.toUpperCase() ?? ""}.`)
    .join(" ");

export function ageOf(p: RawPlayer, now = new Date()): number | null {
  if (!p.birth_date) return null;
  const b = new Date(p.birth_date);
  let age = now.getFullYear() - b.getFullYear();
  const m = now.getMonth() - b.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < b.getDate())) age--;
  return age;
}

// ---- Klubları sırala --------------------------------------------------------------------------
export type ClubCheck = "hit" | "elsewhere" | "used" | "miss";

/** The site's checkClub: right box, in the career but another box, already placed, or not in it. */
export function checkClub(path: PathStep[], filled: boolean[], slot: number, clubId: number): ClubCheck {
  if (path[slot]?.club.id === clubId) return "hit";
  if (path.findIndex((step, i) => i !== slot && !filled[i] && step.club.id === clubId) >= 0) return "elsewhere";
  if (path.some((step) => step.club.id === clubId)) return "used";
  return "miss";
}

/** The next empty box after `from`, going round. */
export function nextEmpty(filled: boolean[], from = 0): number | null {
  for (let k = 0; k < filled.length; k++) {
    const i = (from + k) % filled.length;
    if (!filled[i]) return i;
  }
  return null;
}

/** Klubları sırala settings, as on the site. */
export const LIVES: { key: number; label: string; sub: string }[] = [
  { key: 3, label: "3 səhv", sub: "hər oyunçuya" },
  { key: 5, label: "5 səhv", sub: "hər oyunçuya" },
  { key: 0, label: "Limitsiz", sub: "səhv sayılır" },
];
