import { norm, type FamousMatch, type GameData } from "../../core";

/**
 * Heyəti xatırla, the site's rules (futgrid_app/src/lib/games/lineups.js): a famous match, name
 * the eleven. A name counts by surname, the full name, a known nickname, or with a small typo.
 * The matches come with the game data (famousMatches). No React Native imports, so `npm test`
 * runs it on plain Node.
 */

export type Side = "home" | "away";
export type Slot = { side: Side; index: number; id: string; keys: string[] };
export type Spot = { index: number; x: number; y: number; line: "GK" | "DF" | "MF" | "FW" };
type Team = FamousMatch["home"];

export const playableSides = (m: FamousMatch): Side[] => (["home", "away"] as const).filter((s) => m[s]?.players?.length === 11);

export const matchesOf = (data: GameData): FamousMatch[] => (data.famousMatches ?? []).filter((m) => playableSides(m).length > 0);

export const lines = (formation: string | undefined) => [1, ...String(formation).split("-").map(Number).filter(Boolean)];

/** Where each player stands on the pitch (percent of width and height), keeper at the bottom. */
export function layout(team: Team): Spot[] {
  const rows = lines(team.formation);
  const out: Spot[] = [];
  let i = 0;
  rows.forEach((n, r) => {
    const y = 88 - (r * 76) / Math.max(1, rows.length - 1);
    for (let k = 0; k < n && i < team.players.length; k++, i++) {
      const x = 100 - ((k + 1) * 100) / (n + 1);
      out.push({ index: i, x, y, line: r === 0 ? "GK" : r === 1 ? "DF" : r === rows.length - 1 ? "FW" : "MF" });
    }
  });
  return out;
}

function keysFor(player: { name: string; aliases?: string[] }, shared: Set<string>): Set<string> {
  const full = norm(player.name);
  const tokens = full.split(" ");
  const keys = new Set([full, full.replace(/ /g, "")]);
  for (let k = 1; k < tokens.length; k++) keys.add(tokens.slice(k).join(" "));
  for (const t of tokens) if (t.length >= 4 && !shared.has(t)) keys.add(t);
  for (const a of player.aliases ?? []) keys.add(norm(a));
  return keys;
}

function distance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let best = i;
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j]! + 1, cur[j - 1]! + 1, prev[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
      best = Math.min(best, cur[j]!);
    }
    if (best > max) return max + 1;
    prev = cur;
  }
  return prev[b.length]!;
}

const fuzzyLimit = (len: number) => (len >= 8 ? 2 : len >= 5 ? 1 : 0);

export type Matcher = (guess: string, found: Set<string>, options?: { live?: boolean }) => Slot | "many" | null;

/**
 * The guess checker: an exact key wins; then a unique prefix; then (not while typing) a unique
 * near match. "many" when it fits several players.
 */
export function buildMatcher(match: FamousMatch, sides: Side[]): Matcher {
  const counts = new Map<string, number>();
  for (const s of sides) for (const p of match[s].players) for (const t of new Set(norm(p.name).split(" "))) counts.set(t, (counts.get(t) ?? 0) + 1);
  const shared = new Set([...counts].filter(([, n]) => n > 1).map(([t]) => t));
  const slots: Slot[] = [];
  for (const s of sides) match[s].players.forEach((p, i) => slots.push({ side: s, index: i, id: `${s}:${i}`, keys: [...keysFor(p, shared)] }));

  const unique = (list: Slot[]): Slot | "many" | null => {
    const ids = new Set(list.map((x) => x.id));
    return ids.size === 1 ? list[0]! : ids.size > 1 ? "many" : null;
  };

  return (guess, found, { live = false } = {}) => {
    const g = norm(guess);
    if (g.length < 3) return null;
    const open = slots.filter((slot) => !found.has(slot.id));
    const exact = open.filter((slot) => slot.keys.includes(g));
    if (exact.length) return exact[0]!;
    if (g.length < 4) return null;
    const prefix = unique(open.filter((slot) => slot.keys.some((k) => k.length > g.length && k.startsWith(g))));
    if (prefix && prefix !== "many") return prefix;
    if (live) return null;
    const max = fuzzyLimit(g.length);
    if (max) {
      const near = unique(open.filter((slot) => slot.keys.some((k) => k.length >= 4 && distance(g, k, max) <= max)));
      if (near && near !== "many") return near;
      if (near === "many" || prefix === "many") return "many";
    }
    return prefix === "many" ? "many" : null;
  };
}

export const decadeOf = (m: FamousMatch) => Math.floor(Number(m.date.slice(0, 4)) / 10) * 10;

export type Kind = "ucl" | "wc" | "euro" | "league";
export function kindOf(m: FamousMatch): Kind {
  const c = norm(m.competition);
  if (c.includes("cempionlar liqasi")) return "ucl";
  if (c.includes("dunya kuboku")) return "wc";
  if (c.includes("avropa cempionati")) return "euro";
  return "league";
}

export const KIND_LABEL: Record<Kind, string> = { ucl: "Çempionlar Liqası", wc: "Dünya Kuboku", euro: "Avropa Çempionatı", league: "Liqa oyunları" };

export const decadesOf = (data: GameData) => [...new Set(matchesOf(data).map(decadeOf))].sort((a, b) => a - b);
export const kindsOf = (data: GameData): Kind[] => (["ucl", "wc", "euro", "league"] as const).filter((k) => matchesOf(data).some((m) => kindOf(m) === k));

export type Filter = { decades: number[]; kinds: Kind[] };

export const filterMatches = (data: GameData, filter: Filter) =>
  matchesOf(data).filter(
    (m) => (!filter.decades.length || filter.decades.includes(decadeOf(m))) && (!filter.kinds.length || filter.kinds.includes(kindOf(m))),
  );

/** One game per playable side: "bra-ger-2014:home". */
export const gamesOf = (data: GameData, filter: Filter) =>
  filterMatches(data, filter).flatMap((m) => playableSides(m).map((s) => ({ match: m, sides: [s] as Side[], key: `${m.id}:${s}` })));

const SUFFIX: Record<number, string> = { 0: "ci", 10: "cu", 20: "ci", 30: "cu", 40: "cı", 50: "ci", 60: "cı", 70: "ci", 80: "ci", 90: "cı" };
/** "1990-cı illər" */
export const decadeLabel = (d: number) => `${d}-${SUFFIX[d % 100] ?? "ci"} illər`;

const MONTHS = ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avqust", "sentyabr", "oktyabr", "noyabr", "dekabr"];
/** "8 iyul 2014" */
export const dateLabel = (d: string) => {
  const [y, m, day] = d.split("-");
  return `${Number(day)} ${MONTHS[Number(m) - 1]} ${y}`;
};

/** "L. M." style initials for a found player's circle. */
export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");

export const POS_SHORT: Record<Spot["line"], string> = { GK: "QAP", DF: "MÜD", MF: "YAR", FW: "HÜC" };
