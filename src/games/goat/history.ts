import { getPref, setPref } from "../../lib/prefs";
import type { Standings } from "./logic";

/** Finished tournaments on the phone (the last 30), in the shape the site's vote count takes. */

const HISTORY_KEY = "goat:history";

export type GoatEntry = { size: number; champion: string; final: string[]; semi: string[]; picks: { winner: string; loser: string }[] };

export function readHistory(): GoatEntry[] {
  const list = getPref<GoatEntry[]>(HISTORY_KEY, []);
  return Array.isArray(list) ? list : [];
}

export function saveResult(size: number, result: Standings, picks: { winner: string; loser: string }[] = []): GoatEntry {
  // The server wants everyone who reached the round: final = champion + runner-up,
  // semi = the final pair + the semi-final losers (as the site sends it).
  const champion = result.champion.id;
  const final = [...new Set([champion, ...result.final.map((p) => p.id)])];
  const semi = [...new Set([...final, ...result.semi.map((p) => p.id)])];
  const entry: GoatEntry = { size, champion, final, semi, picks: picks.map((p) => ({ winner: p.winner, loser: p.loser })) };
  setPref(HISTORY_KEY, [entry, ...readHistory()].slice(0, 30));
  return entry;
}
