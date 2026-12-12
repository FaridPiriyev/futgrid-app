/**
 * What a finished game hands to the "Nəticəni paylaş" button. The card adds the player
 * (profile picture, name, rating), the game's cover, the day streak and the futgrid.az footer.
 */

export type ShareStat = { value: string; label: string; tone?: "good" | "gold" | "bad" };

type Base = {
  /** Game key from the catalog (cover image, title, link). */
  game: string;
  /** Small chip next to the game title, e.g. "ÇƏTİN" or "GÜNÜN SÖZÜ #142". Defaults to the game title. */
  chip?: string;
  /** One line under the score, e.g. "Günün futbolçusunu 4 cəhddə tapdım. Sən neçəyə?" */
  line?: string;
  /** Message for "Mətn" (chats); a link to the game is added. Built from the score when missing. */
  text?: string;
};

/** One player's result: a big score, a verdict above it, up to three small numbers below. */
export type SoloShare = Base & {
  kind: "solo";
  verdict: string;
  /** Main part of the score, e.g. "8". */
  score: string;
  /** Grey part after it, e.g. "/10". */
  tail?: string;
  /** Up to two; the day streak is added as the third. */
  stats?: ShareStat[];
};

/** Wordle: coloured squares only (no letters, so the word stays secret). */
export type WordleShare = Base & {
  kind: "wordle";
  rows: ("g" | "y" | "x")[][];
  score: string;
  tail?: string;
};

/** Two people on one phone: two names, the score, a crown on the winner. */
export type DuelShare = Base & {
  kind: "duel";
  players: [{ name: string; score: number }, { name: string; score: number }];
  /** 0, 1, or null for a draw. */
  winner: 0 | 1 | null;
  /** This side is the phone's owner: shown with their profile name and picture (games against a bot). */
  me?: 0 | 1;
};

export type ShareData = SoloShare | WordleShare | DuelShare;

/** The verdict line for a score out of a maximum. */
export function verdictFor(score: number, max: number, record = false): string {
  if (record && score > 0) return "YENİ REKORD!";
  const ratio = max > 0 ? score / max : 0;
  if (ratio >= 1) return "MÜKƏMMƏL!";
  if (ratio >= 0.7) return "ƏLA NƏTİCƏ";
  if (ratio >= 0.4) return "YAXŞI CƏHD";
  return "REVANŞ LAZIMDIR";
}

/** Verdict for open-ended scores (streaks, points with no maximum). */
export function verdictForRun(score: number, record: boolean): string {
  if (record && score > 0) return "YENİ REKORD!";
  if (score >= 15) return "ƏLA NƏTİCƏ";
  if (score >= 5) return "YAXŞI CƏHD";
  return "REVANŞ LAZIMDIR";
}
