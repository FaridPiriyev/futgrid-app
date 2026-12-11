import { XOX_LINES, generateGrid, shuffle, type Category, type GameData, type RawPlayer, type XoxGrid } from "../../core";

/**
 * Futbol X0X, the site's rules (futgrid_app/src/lib/games/x0x.js, components/games/x0x).
 * The grid comes from game-core's generateGrid, the code the server checks a ranked grid with.
 * No React Native imports, so `npm test` runs it on plain Node.
 */

export { XOX_LINES as LINES, generateGrid, type XoxGrid };

export type Difficulty = "easy" | "normal" | "hard";
export type Mark = "X" | "O" | "solo";
export type Cell = { mark: Mark; playerId: number; name: string } | null;
export type Categories = { club: boolean; country: boolean; trophy: boolean; coach: boolean };

export const GUESSES = 9;
export const emptyBoard = (): Cell[] => Array(9).fill(null);

export const DIFFICULTIES: { key: Difficulty; label: string; sub: string }[] = [
  { key: "easy", label: "Asan", sub: "ən məşhurlar" },
  { key: "normal", label: "Normal", sub: "tanınmışlar" },
  { key: "hard", label: "Çətin", sub: "hamısı" },
];

export const CATEGORY_TYPES: { key: keyof Categories; label: string; locked?: boolean }[] = [
  { key: "club", label: "Klublar", locked: true },
  { key: "country", label: "Ölkələr" },
  { key: "trophy", label: "Kuboklar" },
  { key: "coach", label: "Məşqçilər" },
];

/** Same screen: steals and turn time (the site's OPTIONS); rounds go on until you stop. */
export type Steals = "none" | 3 | "unlimited";
export const STEALS: { key: Steals; label: string }[] = [
  { key: "none", label: "Yox" },
  { key: 3, label: "3 dəfə" },
  { key: "unlimited", label: "Limitsiz" },
];
export const TIMERS = [
  { key: 15, label: "Sürətli", sub: "15 san." },
  { key: 40, label: "Normal", sub: "40 san." },
  { key: 60, label: "Taktik", sub: "60 san." },
  { key: 0, label: "Limitsiz", sub: "vaxt yoxdur" },
];
export const stealPool = (s: Steals): number | null => (s === "none" ? null : s === "unlimited" ? Infinity : s);

export const cellCats = (grid: XoxGrid, cell: number): [Category, Category] => [
  grid.rows[Math.floor(cell / 3)]!,
  grid.cols[cell % 3]!,
];

const intersect = (a: Set<number>, b: Set<number>): number[] => {
  const [s, l] = a.size < b.size ? [a, b] : [b, a];
  const out: number[] = [];
  for (const id of s) if (l.has(id)) out.push(id);
  return out;
};

export function cellAnswers(data: GameData, grid: XoxGrid, cell: number): RawPlayer[] {
  const [r, c] = cellCats(grid, cell);
  return intersect(r.ids, c.ids)
    .map((id) => data.playersById.get(id))
    .filter((p): p is RawPlayer => Boolean(p));
}

export function checkAnswer(grid: XoxGrid, cell: number, player: RawPlayer, board: Cell[]): "ok" | "used" | "wrong" {
  if (board.some((b) => b?.playerId === player.id)) return "used";
  const [r, c] = cellCats(grid, cell);
  return r.ids.has(player.id) && c.ids.has(player.id) ? "ok" : "wrong";
}

export function winnerOf(board: Cell[]): { mark: Mark; line: readonly number[] } | null {
  for (const line of XOX_LINES) {
    const [a, b, c] = line;
    const first = board[a];
    if (first?.mark && first.mark === board[b]?.mark && first.mark === board[c]?.mark) return { mark: first.mark, line };
  }
  return null;
}

export const isFull = (board: Cell[]) => board.every(Boolean);

/** The best-known answers still free, for "Cavablar" after the game. */
export function sampleAnswers(data: GameData, grid: XoxGrid, cell: number, board: Cell[] = [], limit = 3): RawPlayer[] {
  const used = new Set(board.filter(Boolean).map((b) => b!.playerId));
  return cellAnswers(data, grid, cell)
    .filter((p) => !used.has(p.id))
    .sort((a, b) => (b.market_value?.amount_eur ?? 0) - (a.market_value?.amount_eur ?? 0))
    .slice(0, limit);
}

/** Four names, one right: the "Çoxseçimli" option. */
export function multipleChoice(data: GameData, grid: XoxGrid, cell: number, board: Cell[], random = Math.random): RawPlayer[] {
  const used = new Set(board.filter(Boolean).map((b) => b!.playerId));
  const [r, c] = cellCats(grid, cell);
  const right = shuffle(cellAnswers(data, grid, cell).filter((p) => !used.has(p.id)), random)[0];
  if (!right) return [];
  const near = [...r.ids, ...c.ids].filter((id) => !(r.ids.has(id) && c.ids.has(id)));
  const wrong: RawPlayer[] = [];
  for (const id of shuffle(near, random)) {
    const p = data.playersById.get(id);
    if (p && !wrong.includes(p)) wrong.push(p);
    if (wrong.length === 3) break;
  }
  let guard = 0;
  while (wrong.length < 3 && guard++ < 1000) {
    const p = data.players[Math.floor(random() * data.players.length)];
    if (p && (!r.ids.has(p.id) || !c.ids.has(p.id)) && !wrong.includes(p)) wrong.push(p);
  }
  return shuffle([right, ...wrong], random);
}

/** Rarity points: a cell few could answer is worth more (100 / answers). */
export const rarityOf = (grid: XoxGrid, board: Cell[]) =>
  board.reduce((sum, b, i) => (b ? sum + Math.round(100 / Math.max(1, grid.answers[i] ?? 1)) : sum), 0);

/** The site's daily grid key: the same grid as on futgrid.az for the same day and settings. */
export function dailyKey(date: string, difficulty: Difficulty, categories: Categories): string {
  const cats = Object.entries(categories)
    .filter(([, v]) => v)
    .map(([k]) => k)
    .sort()
    .join(",");
  return `${date}|all|${difficulty}|${cats}`;
}
