/**
 * Builds the offline level packs from FutGrid's player data with the same game rules as
 * futgrid.az (a copy of the site's game-core lives in scripts/game-core).
 *
 *   npm run levels -- --data <folder with players.json, clubs.json, ...>
 *
 * Without --data it looks for the site repo next to this one:
 * ../futgrid/futgrid_app/public/data (or set FUTGRID_DATA).
 *
 * Output: mobile/assets/levels/*.json. Only what a level needs goes in (names, club names,
 * market values, answer ids); no photos or logos, so the app stays small and works offline.
 * Seeds are fixed, so running it again with the same data gives the same levels.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  buildHigherLowerPuzzle,
  byFame,
  careerPool,
  countryFlag,
  createGameData,
  generateGrid,
  norm,
  orderPool,
  pathIds,
  seedFrom,
  seeded,
  shuffle,
  surnameOf,
  wordlePool,
  type Category,
  type GameData,
  type HLRound,
  type RawPlayer,
} from "./game-core/index";

const here = dirname(fileURLToPath(import.meta.url));
const repo = resolve(here, "..");
const out = resolve(here, "../assets/levels");

// ---- data -------------------------------------------------------------------------------
const flag = process.argv.indexOf("--data");
const dataDirs = [
  flag > 0 ? process.argv[flag + 1] : undefined,
  process.env.FUTGRID_DATA,
  resolve(repo, "../futgrid/futgrid_app/public/data"),
  resolve(repo, "../futgrid/packages/game-core/data"),
].filter((dir): dir is string => Boolean(dir));

function dataFile(name: string, optional = false): unknown {
  for (const dir of dataDirs) {
    const path = resolve(dir, name);
    if (existsSync(path)) return JSON.parse(readFileSync(path, "utf8"));
  }
  if (optional) return undefined;
  throw new Error(
    `${name} tapılmadı. Saytın data qovluğunu göstər: npm run levels -- --data ../futgrid/futgrid_app/public/data\n` +
      `Baxılan yerlər: ${dataDirs.join(", ")}`,
  );
}

const data: GameData = createGameData({
  clubs: dataFile("clubs.json") as GameData["clubs"],
  players: dataFile("players.json") as RawPlayer[],
  trophies: (dataFile("trophies.json", true) ?? []) as GameData["trophies"],
  countries: (dataFile("countries.json", true) ?? []) as GameData["countries"],
  coaches: (dataFile("coaches.json", true) ?? []) as GameData["coaches"],
});

// ---- level layout -------------------------------------------------------------------------
/** Three chapters of 20 levels each: easy 1-20, normal 21-40, hard 41-60. */
export const CHAPTERS = ["easy", "normal", "hard"] as const;
const PER_CHAPTER = 20;
type Level = { n: number; difficulty: (typeof CHAPTERS)[number] } & Record<string, unknown>;

const club = (id: number): string => {
  const c = data.clubsById.get(id);
  return c?.name ?? String(id);
};

/**
 * Best-known first for the name search: highest market value a player ever had, so a
 * retired star (Modrić, Suárez) comes before a young namesake with a higher value today.
 */
const peak = (p: RawPlayer) => Math.max(p.market_value?.amount_eur ?? 0, p.market_value?.highest_eur ?? 0);
const byPeak = (a: RawPlayer, b: RawPlayer) => peak(b) - peak(a) || byFame(a, b);

/** Every player a level refers to, for the name search and the result screens. */
const usedPlayers = new Set<number>();
const use = (id: number) => {
  usedPlayers.add(id);
  return id;
};

function chapterLevels(
  game: string,
  build: (difficulty: (typeof CHAPTERS)[number], index: number, random: () => number) => Record<string, unknown>,
): Level[] {
  const levels: Level[] = [];
  CHAPTERS.forEach((difficulty, chapter) => {
    for (let i = 0; i < PER_CHAPTER; i++) {
      const n = chapter * PER_CHAPTER + i + 1;
      const random = seeded(seedFrom(`futgrid-app:${game}:${n}`));
      levels.push({ n, difficulty, ...build(difficulty, i, random) });
    }
  });
  return levels;
}

/**
 * Picks `perLevel` items for each of the 20 levels of a chapter from `pool` (best-known first),
 * without repeats, and orders the levels from easiest to hardest by how well-known the picks are.
 */
function progressive<T>(pool: T[], key: string, perLevel: number): T[][] {
  const rank = new Map(pool.map((item, index) => [item, index]));
  const picked = shuffle(pool, seeded(seedFrom(key))).slice(0, PER_CHAPTER * perLevel);
  const groups: T[][] = [];
  for (let i = 0; i < PER_CHAPTER; i++) groups.push(picked.slice(i * perLevel, (i + 1) * perLevel));
  const weight = (group: T[]) => group.reduce((sum, item) => sum + (rank.get(item) ?? 0), 0) / group.length;
  return groups.sort((a, b) => weight(a) - weight(b));
}

type Chapter = (typeof CHAPTERS)[number];
const byChapter = <T>(make: (difficulty: Chapter) => T[][]) =>
  Object.fromEntries(CHAPTERS.map((d) => [d, make(d)])) as Record<Chapter, T[][]>;

// ---- Futbol Wordle: one surname per level ---------------------------------------------------
function wordle() {
  const ranges = { easy: [0, 120], normal: [120, 260], hard: [260, 1500] } as const;
  const { dict, targets } = wordlePool(data, "hard");
  const picks = byChapter((d) => progressive(targets.slice(ranges[d][0], ranges[d][1]), `wordle:${d}`, 1));
  const levels = chapterLevels("wordle", (difficulty, index) => {
    const [player] = picks[difficulty][index] ?? [];
    if (!player) throw new Error("wordle: empty pool");
    return { word: surnameOf(player), player: use(player.id) };
  });
  return { levels, dict: [...dict].sort() };
}

// ---- Yüksək yoxsa Aşağı: a chain of comparisons ---------------------------------------------
function higherLower() {
  const length = { easy: [5, 9], normal: [7, 12], hard: [9, 15] } as const;
  return chapterLevels("higherLower", (difficulty, index, random) => {
    const [from, to] = length[difficulty];
    const rounds = from + Math.round(((to - from) * index) / (PER_CHAPTER - 1));
    const puzzle = buildHigherLowerPuzzle(0, { difficulty, rounds }, data, random);
    const seq = puzzle.sequence as HLRound[];
    const chain = [seq[0]!.aId, ...seq.map((round) => round.bId)];
    return {
      players: chain.map((id) => {
        const p = data.playersById.get(id)!;
        use(id);
        const current = p.current_club_id ? data.clubsById.get(p.current_club_id)?.name : p.current_club_name;
        return { id, value: p.market_value?.amount_eur ?? 0, club: current ?? "" };
      }),
    };
  });
}

// ---- Karyera yolu: three careers per level ---------------------------------------------------
function career() {
  const picks = byChapter((d) => progressive(careerPool(data, d), `career:${d}`, 3));
  return chapterLevels("career", (difficulty, index) => ({
    rounds: (picks[difficulty][index] ?? []).map((p) => ({ player: use(p.id), path: pathIds(data, p).map(club) })),
  }));
}

// ---- Klubları sırala: two players per level ------------------------------------------------
function clubOrder() {
  // Longer careers are harder to order on a phone screen: 3-5 clubs on easy, up to 8 on hard.
  const maxClubs = { easy: 5, normal: 6, hard: 8 } as const;
  const picks = byChapter((d) =>
    progressive(
      orderPool(data, d).filter((p) => {
        const steps = pathIds(data, p).length;
        return steps >= 3 && steps <= maxClubs[d];
      }),
      `order:${d}`,
      2,
    ),
  );
  return chapterLevels("clubOrder", (difficulty, index) => ({
    rounds: (picks[difficulty][index] ?? []).map((p) => ({ player: use(p.id), path: pathIds(data, p).map(club) })),
  }));
}

// ---- Futbol X0X: one grid per level ----------------------------------------------------------
// Azerbaijani names, as the site shows them (futgrid.az, X0X categories).
const TROPHY_AZ: Record<string, string> = {
  ucl: "Çempionlar Liqası", world_cup: "Dünya Kuboku", euro: "Avropa Çempionatı", copa_america: "Kopa Amerika",
  ballon_dor: "Qızıl Top", premier_league: "Premyer Liqa", la_liga: "La Liga", bundesliga: "Bundesliqa",
  serie_a: "Serie A", ligue_1: "Liqa 1", europa_league: "Avropa Liqası", club_world_cup: "Klub Dünya Kuboku",
  uefa_super_cup: "UEFA Superkuboku", nations_league: "Millətlər Liqası", golden_boy: "Qızıl Oğlan",
  eredivisie: "Eredivisie", primeira_liga: "Primeyra Liqa", conference_league: "Konfrans Liqası",
  fa_cup: "İngiltərə Kuboku", copa_del_rey: "İspaniya Kuboku", dfb_pokal: "Almaniya Kuboku",
  coppa_italia: "İtaliya Kuboku", coupe_de_france: "Fransa Kuboku", super_lig: "Süper Liq",
  scottish_premiership: "Şotlandiya çempionatı", saudi_pro_league: "Səudiyyə Pro Liqası", mls_cup: "MLS Kuboku",
  golden_shoe: "Qızıl Buts",
};

function categoryLabel(c: Category): string {
  if (c.type === "country" && c.code) return data.countriesByCode.get(c.code)?.name ?? c.label;
  if (c.type === "trophy" && c.trophyId) {
    const name = TROPHY_AZ[c.trophyId] ?? c.label;
    return (c.min ?? 1) > 1 ? `${name} ×${c.min}` : name;
  }
  return c.label;
}

const categoryView = (c: Category) => ({
  type: c.type,
  label: categoryLabel(c),
  ...(c.type === "country" && c.code ? { flag: countryFlag(c.code, data) } : {}),
});

function xox() {
  // The site's "hard" grid (cells with a single answer) is too hard for a level you must
  // finish to go on, so the chapters use one step easier rules than the site.
  const rules = {
    easy: { difficulty: "easy", categories: {} },
    normal: { difficulty: "easy", categories: { country: true } },
    hard: { difficulty: "normal", categories: { country: true, trophy: true } },
  } as const;
  return chapterLevels("xox", (difficulty, _index, random) => {
    const rule = rules[difficulty];
    const grid = generateGrid(data, { difficulty: rule.difficulty, categories: rule.categories, random, tries: 600 });
    if (!grid) throw new Error(`xox: no grid for ${difficulty}`);
    const cells: number[][] = [];
    for (const row of grid.rows) {
      for (const col of grid.cols) {
        const ids = [...row.ids].filter((id) => col.ids.has(id));
        // Best-known answers first: the result screen shows the top few.
        ids.sort((a, b) => byPeak(data.playersById.get(a)!, data.playersById.get(b)!));
        ids.forEach(use);
        cells.push(ids);
      }
    }
    return { rows: grid.rows.map(categoryView), cols: grid.cols.map(categoryView), cells };
  });
}

// ---- name index for search -------------------------------------------------------------------
/** Players the name search knows: every answer above plus the best-known players as decoys. */
function nameIndex() {
  const famous = [...data.players].sort(byFame).slice(0, 6000);
  for (const p of famous) usedPlayers.add(p.id);
  return [...usedPlayers]
    .map((id) => data.playersById.get(id))
    .filter((p): p is RawPlayer => Boolean(p))
    .sort(byPeak)
    .map((p) => {
      const aliases = (p.aliases ?? []).filter((a) => norm(a) && norm(a) !== norm(p.name));
      return aliases.length ? [p.id, p.name, p.nationality_code ?? "", aliases] : [p.id, p.name, p.nationality_code ?? ""];
    });
}

// ---- write -----------------------------------------------------------------------------------
mkdirSync(out, { recursive: true });
const write = (name: string, value: unknown) => {
  const json = JSON.stringify(value);
  writeFileSync(resolve(out, name), json);
  console.log(`${name.padEnd(18)} ${(json.length / 1024).toFixed(0).padStart(5)} KB`);
};

const w = wordle();
write("wordle.json", w.levels);
write("wordle-dict.json", w.dict);
write("higherLower.json", higherLower());
write("career.json", career());
write("clubOrder.json", clubOrder());
write("xox.json", xox());
write("players.json", nameIndex());
