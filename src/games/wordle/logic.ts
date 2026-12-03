/**
 * Futbol Wordle, pure rules (no React Native here, so it runs in `npm test`).
 * The daily puzzle lives on the server: it knows the word, checks the dictionary and
 * returns the colours for each guess. The app only shows them.
 */

export type Mark = "hit" | "near" | "miss";
export type Row = { word: string; marks: Mark[] };
export type Difficulty = "easy" | "normal" | "hard";

export const MAX_TRIES = 6;
export const KEYBOARD = ["qwertyuiop", "asdfghjkl", "zxcvbnm"] as const;

export const DIFFICULTIES: { key: Difficulty; label: string; sub: string }[] = [
  { key: "easy", label: "Asan", sub: "ən məşhurlar" },
  { key: "normal", label: "Normal", sub: "tanınmışlar" },
  { key: "hard", label: "Çətin", sub: "hamısı" },
];

const RANK: Record<Mark, number> = { miss: 1, near: 2, hit: 3 };

/** Best colour each letter has had so far, for the keyboard. */
export function keyStates(rows: Row[]): Record<string, Mark> {
  const out: Record<string, Mark> = {};
  for (const { word, marks } of rows) {
    for (let i = 0; i < word.length; i++) {
      const letter = word[i] ?? "";
      const mark = marks[i];
      if (!letter || !mark) continue;
      const seen = out[letter];
      if (!seen || RANK[mark] > RANK[seen]) out[letter] = mark;
    }
  }
  return out;
}

export const isSolved = (rows: Row[]): boolean => rows.some((row) => row.marks.length > 0 && row.marks.every((m) => m === "hit"));

/** Only a–z can be typed; the server accepts 4–8 letters. */
export const isLetter = (key: string): boolean => /^[a-z]$/.test(key);

const MONTHS = ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avqust", "sentyabr", "oktyabr", "noyabr", "dekabr"];

/** "2026-12-04" → "4 dekabr" */
export function formatDay(date: string): string {
  const [, m, d] = date.split("-").map(Number);
  if (!m || !d) return date;
  return `${d} ${MONTHS[m - 1] ?? ""}`.trim();
}

/** Text for the share sheet: the coloured squares without the letters. */
export function shareText(rows: Row[], solved: boolean, date: string, difficulty: Difficulty): string {
  const square: Record<Mark, string> = { hit: "🟩", near: "🟨", miss: "⬛" };
  const level = DIFFICULTIES.find((d) => d.key === difficulty)?.label ?? "";
  const head = `FutGrid Wordle · ${formatDay(date)} · ${level} · ${solved ? rows.length : "X"}/${MAX_TRIES}`;
  return [head, ...rows.map((row) => row.marks.map((m) => square[m]).join(""))].join("\n");
}

/** The daily word changes at midnight in Baku (UTC+4, no daylight saving). */
export function msUntilNextBakuDay(now = Date.now()): number {
  const offset = 4 * 60 * 60 * 1000;
  const day = 24 * 60 * 60 * 1000;
  const next = Math.floor((now + offset) / day) * day + day - offset;
  return next - now;
}

export function clock(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(Math.floor(total / 3600))}:${pad(Math.floor((total % 3600) / 60))}:${pad(total % 60)}`;
}

/** Server error → short message under the grid. */
export function guessError(code: string, rules: string[], fallback: string): string {
  if (rules.includes("not_in_dictionary")) return "Bu söz futbolçu adları arasında yoxdur";
  if (code === "CONFLICT") return "Bu sözü artıq yazmısan";
  if (code === "VALIDATION_FAILED") return "Yalnız latın hərfləri yaz";
  if (code === "NETWORK") return fallback;
  return "Cavab göndərilmədi. Yenidən cəhd et.";
}
