import { buildSearch, type IndexedPlayer, type SearchEntry } from "./lib/rules";

/**
 * Offline level packs, made by scripts/build-levels.ts from the site's data.
 * 60 levels per game: chapters easy (1-20), normal (21-40), hard (41-60).
 */
export type Difficulty = "easy" | "normal" | "hard";
export type GameKey = "wordle" | "higherLower" | "career" | "clubOrder" | "xox";

interface Base {
  n: number;
  difficulty: Difficulty;
}
export interface WordleLevel extends Base {
  word: string;
  player: number;
}
export interface HigherLowerLevel extends Base {
  players: { id: number; value: number; club: string }[];
}
export interface PathLevel extends Base {
  rounds: { player: number; path: string[] }[];
}
export interface XoxCategory {
  type: "club" | "country" | "trophy" | "coach";
  label: string;
  flag?: string;
}
export interface XoxLevel extends Base {
  rows: XoxCategory[];
  cols: XoxCategory[];
  cells: number[][];
}

export const LEVELS = {
  wordle: require("../assets/levels/wordle.json") as WordleLevel[],
  higherLower: require("../assets/levels/higherLower.json") as HigherLowerLevel[],
  career: require("../assets/levels/career.json") as PathLevel[],
  clubOrder: require("../assets/levels/clubOrder.json") as PathLevel[],
  xox: require("../assets/levels/xox.json") as XoxLevel[],
};

const rawPlayers = require("../assets/levels/players.json") as IndexedPlayer[];
const rawDict = require("../assets/levels/wordle-dict.json") as string[];

let search: SearchEntry[] | null = null;
let names: Map<number, SearchEntry> | null = null;
let dict: Set<string> | null = null;

/** Built on first use, not at start-up. */
export function playerSearch(): SearchEntry[] {
  search ??= buildSearch(rawPlayers);
  return search;
}

export function playerName(id: number): string {
  names ??= new Map(playerSearch().map((entry) => [entry.id, entry]));
  return names.get(id)?.name ?? "—";
}

export function playerCountry(id: number): string {
  names ??= new Map(playerSearch().map((entry) => [entry.id, entry]));
  return names.get(id)?.country ?? "";
}

export function wordleDict(): Set<string> {
  dict ??= new Set(rawDict);
  return dict;
}

export const CHAPTERS: { key: Difficulty; title: string; from: number; to: number }[] = [
  { key: "easy", title: "Asan", from: 1, to: 20 },
  { key: "normal", title: "Normal", from: 21, to: 40 },
  { key: "hard", title: "Çətin", from: 41, to: 60 },
];

export interface GameInfo {
  key: GameKey;
  title: string;
  tag: string;
  rule: string;
}

export const GAMES: GameInfo[] = [
  {
    key: "wordle",
    title: "Futbol Wordle",
    tag: "Söz",
    rule: "Futbolçunun soyadını 6 cəhddə tap. Yaşıl hərf yerindədir, sarı hərf sözdə var, amma başqa yerdə.",
  },
  {
    key: "higherLower",
    title: "Yüksək yoxsa Aşağı?",
    tag: "Seriya",
    rule: "Növbəti futbolçunun bazar dəyəri yuxarıdakından çoxdur, yoxsa az? Zənciri sona qədər apar.",
  },
  {
    key: "career",
    title: "Karyera yolu",
    tag: "Bilik",
    rule: "Klubların ardıcıllığına bax və bu yolu keçən futbolçunu tap. Hər səviyyədə 3 karyera.",
  },
  {
    key: "xox",
    title: "Futbol X0X",
    tag: "Strategiya",
    rule: "Sətir və sütunun kəsişməsində oynamış futbolçunu yaz. Bir xətti (3 xana) tamamla.",
  },
  {
    key: "clubOrder",
    title: "Klubları sırala",
    tag: "Bilik",
    rule: "Futbolçunun klublarını karyera sırası ilə düz: birincidən sonuncuya.",
  },
];

export const gameInfo = (key: string): GameInfo | undefined => GAMES.find((game) => game.key === key);
export const levelCount = (key: GameKey): number => LEVELS[key].length;
