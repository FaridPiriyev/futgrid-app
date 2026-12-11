import { byFame, type Entity, type GameData, type RawClub, type RawPlayer } from "../../core";
import { ageOf } from "../career/logic";
import { countryLabel } from "../shared/labels";

/**
 * 20 sual, the site's rules (futgrid_app/src/lib/games/questions.js): a hidden player, yes/no
 * questions answered from the data; a question the data cannot answer is not counted.
 * No React Native imports, so `npm test` runs it on plain Node.
 */

export type Difficulty = "easy" | "normal" | "hard";
export type Era = "active" | "all";
export type Question = { id: string; text: string; test: (p: RawPlayer, data: GameData) => boolean | null; entity?: Entity };
export type QuestionGroup = { key: string; label: string; items: Question[] };

const TOP5 = ["Premier League", "La Liga", "Serie A", "Bundesliga", "Ligue 1"];
const BIG_SIX = /^(arsenal|chelsea|liverpool|manchester-city|manchester-united|tottenham-hotspur)$/;

const clubsOf = (data: GameData, p: RawPlayer): RawClub[] =>
  (p.club_history ?? []).map((id) => data.clubsById.get(id)).filter((c): c is RawClub => Boolean(c));
const confed = (data: GameData, code: string | undefined | null): string | null =>
  (code ? (data.countriesByCode.get(code)?.confederation as string | undefined) : undefined) ?? null;
const trophy = (p: RawPlayer, id: string) => (p.trophies ?? []).some((t) => t.id === id && (t.count ?? 1) > 0);
const hasClubs = (p: RawPlayer) => (p.club_history ?? []).length > 0;
const maxValue = (p: RawPlayer) => Math.max(p.market_value?.amount_eur ?? 0, p.market_value?.highest_eur ?? 0);
const league = (c: RawClub) => c.league as string | undefined;

const inLeague = (name: string) => (p: RawPlayer, data: GameData) => (hasClubs(p) ? clubsOf(data, p).some((c) => league(c) === name) : null);
const inCountry = (cc: string) => (p: RawPlayer, data: GameData) => (hasClubs(p) ? clubsOf(data, p).some((c) => c.country_id === cc) : null);
const isPos = (pos: string) => (p: RawPlayer) => (p.position ? p.position === pos : null);
const fromConfed =
  (...list: string[]) =>
  (p: RawPlayer, data: GameData) => {
    const c = confed(data, p.nationality_code);
    return c ? list.includes(c) : null;
  };

export const QUESTION_GROUPS: QuestionGroup[] = [
  {
    key: "general",
    label: "Ümumi",
    items: [
      { id: "active", text: "Hazırda oynayır?", test: (p) => p.is_active !== false },
      { id: "age30", text: "30 yaşdan böyükdür?", test: (p) => { const a = ageOf(p); return a == null ? null : a > 30; } },
      { id: "born2000", text: "2000-ci ildən sonra doğulub?", test: (p) => (p.birth_date ? Number(p.birth_date.slice(0, 4)) >= 2000 : null) },
      { id: "left", text: "Sol ayaqlıdır?", test: (p) => (p.preferred_foot ? p.preferred_foot === "left" : null) },
    ],
  },
  {
    key: "position",
    label: "Mövqe",
    items: [
      { id: "gk", text: "Qapıçıdır?", test: isPos("GK") },
      { id: "df", text: "Müdafiəçidir?", test: isPos("DF") },
      { id: "mf", text: "Yarımmüdafiəçidir?", test: isPos("MF") },
      { id: "fw", text: "Hücumçudur?", test: isPos("FW") },
    ],
  },
  {
    key: "nation",
    label: "Milliyyət",
    items: [
      { id: "uefa", text: "Avropalıdır?", test: fromConfed("UEFA") },
      { id: "conmebol", text: "Cənubi Amerikalıdır?", test: fromConfed("CONMEBOL") },
      { id: "caf", text: "Afrikalıdır?", test: fromConfed("CAF") },
      { id: "afc", text: "Asiya və ya Okeaniyadandır?", test: fromConfed("AFC", "OFC") },
      { id: "concacaf", text: "Şimali və ya Mərkəzi Amerikadandır?", test: fromConfed("CONCACAF") },
    ],
  },
  {
    key: "league",
    label: "Liqalar",
    items: [
      { id: "top5", text: "Top-5 liqada oynayıb?", test: (p, d) => (hasClubs(p) ? clubsOf(d, p).some((c) => TOP5.includes(league(c) ?? "")) : null) },
      { id: "pl", text: "Premyer Liqada oynayıb?", test: inLeague("Premier League") },
      { id: "laliga", text: "La Liqada oynayıb?", test: inLeague("La Liga") },
      { id: "seriea", text: "Serie A-da oynayıb?", test: inLeague("Serie A") },
      { id: "bundes", text: "Bundesliqada oynayıb?", test: inLeague("Bundesliga") },
      { id: "ligue1", text: "Liqa 1-də oynayıb?", test: inLeague("Ligue 1") },
      { id: "tr", text: "Türkiyədə oynayıb?", test: inCountry("TR") },
      { id: "az", text: "Azərbaycanda oynayıb?", test: inCountry("AZ") },
      {
        id: "outside",
        text: "Avropadan kənarda oynayıb?",
        test: (p, d) => (hasClubs(p) ? clubsOf(d, p).some((c) => confed(d, c.country_id === "GB" ? "GB-ENG" : (c.country_id as string | undefined)) !== "UEFA") : null),
      },
    ],
  },
  {
    key: "club",
    label: "Klublar",
    items: [
      { id: "bigsix", text: "İngiltərənin “böyük altılığında” oynayıb?", test: (p, d) => (hasClubs(p) ? clubsOf(d, p).some((c) => BIG_SIX.test(c.slug ?? "")) : null) },
      { id: "clubs4", text: "4 və ya daha çox klubda oynayıb?", test: (p) => (hasClubs(p) ? p.club_history!.length >= 4 : null) },
      { id: "oneclub", text: "Bütün karyerası bir klubdadır?", test: (p) => (hasClubs(p) ? new Set(p.club_history).size === 1 : null) },
    ],
  },
  {
    key: "trophy",
    label: "Kuboklar",
    items: [
      { id: "ucl", text: "Çempionlar Liqasını qazanıb?", test: (p) => trophy(p, "ucl") },
      { id: "wc", text: "Dünya çempionudur?", test: (p) => trophy(p, "world_cup") },
      { id: "cont", text: "Avropa və ya Kopa Amerika çempionudur?", test: (p) => trophy(p, "euro") || trophy(p, "copa_america") },
      { id: "bdor", text: "Qızıl topu qazanıb?", test: (p) => trophy(p, "ballon_dor") },
    ],
  },
  {
    key: "numbers",
    label: "Rəqəmlər",
    items: [
      { id: "caps50", text: "Milli komandada 50+ oyunu var?", test: (p) => (p.international?.caps ?? 0) >= 50 },
      { id: "value50", text: "Bazar dəyəri 50 mln €-ya çatıb?", test: (p) => (maxValue(p) ? maxValue(p) >= 5e7 : null) },
    ],
  },
];

export const QUESTIONS = new Map(QUESTION_GROUPS.flatMap((g) => g.items.map((q) => [q.id, q])));

/** "Barcelona klubunda oynayıb?" or "Braziliya futbolçusudur?" for a picked club or country. */
export function entityQuestion(data: GameData, entity: Entity): Question {
  if (entity.type === "club" && entity.club) {
    const club = entity.club;
    return {
      id: entity.key,
      text: `${entity.label} klubunda oynayıb?`,
      entity,
      test: (p) => (hasClubs(p) ? p.club_history!.includes(club.id) : entity.ids.has(p.id)),
    };
  }
  return {
    id: entity.key,
    text: `${countryLabel(data, entity.code ?? "")} futbolçusudur?`,
    entity,
    test: (p) => (p.nationality_code ? p.nationality_code === entity.code : null),
  };
}

/** Yes, no, or null when the data does not know (that question is not counted). */
export function answerOf(question: Question, player: RawPlayer, data: GameData): boolean | null {
  const v = question.test(player, data);
  return v == null ? null : Boolean(v);
}

const POOLS: Record<Difficulty, number> = { easy: 120, normal: 450, hard: 1400 };
const pools = new WeakMap<GameData, Map<string, RawPlayer[]>>();

/** Players who can be the hidden one: known country, position, clubs and birth date; best-known first. */
export function secretPool(data: GameData, difficulty: Difficulty, era: Era): RawPlayer[] {
  let byKey = pools.get(data);
  if (!byKey) pools.set(data, (byKey = new Map()));
  const key = `${difficulty}:${era}`;
  const known = byKey.get(key);
  if (known) return known;
  const players = era === "all" ? data.players : data.players.filter((p) => p.is_active !== false);
  const ok = players.filter((p) => p.nationality_code && p.position && hasClubs(p) && p.birth_date);
  const pool = [...ok].sort(byFame).slice(0, POOLS[difficulty] ?? POOLS.normal);
  byKey.set(key, pool);
  return pool;
}

export function pickSecret(data: GameData, difficulty: Difficulty, era: Era, avoid: Set<number> = new Set(), random = Math.random): RawPlayer {
  const all = secretPool(data, difficulty, era);
  const pool = all.filter((p) => !avoid.has(p.id));
  const list = pool.length ? pool : all;
  return list[Math.floor(random() * list.length)]!;
}

export const LEVELS: { key: Difficulty; label: string; sub: string }[] = [
  { key: "easy", label: "Asan", sub: "ən məşhurlar" },
  { key: "normal", label: "Normal", sub: "tanınmışlar" },
  { key: "hard", label: "Çətin", sub: "geniş seçim" },
];
export const ERAS: { key: Era; label: string; sub: string }[] = [
  { key: "active", label: "Aktiv", sub: "indiki futbolçular" },
  { key: "all", label: "Bütün zamanlar", sub: "legendlər daxil" },
];
export const LIMITS = [10, 15, 20].map((n) => ({ key: n, label: `${n} sual` }));

export type Item = { id: string; text: string; answer: boolean | null; kind: "q" | "guess" };
/** Questions that count: every asked one the data could answer, and every guess. */
export const usedOf = (items: Item[]) => items.filter((i) => i.answer !== null).length;

export type SideKey = "A" | "B";
/**
 * Same screen: who asks next after `side`'s question (the site's SualDuo `after`). When A finds the
 * player first, B still gets a last chance; finding it in the same number of turns is a draw.
 */
export function afterTurn(
  side: SideKey,
  items: Record<SideKey, Item[]>,
  found: Record<SideKey, number | null>,
  max: number,
): { next: SideKey; lastChance?: boolean } | { winner: SideKey | null } {
  const canA = usedOf(items.A) < max;
  const canB = usedOf(items.B) < max;
  if (side === "A") {
    if (found.A != null) return canB ? { next: "B", lastChance: true } : { winner: "A" };
    if (canB) return { next: "B" };
    if (canA) return { next: "A" };
    return { winner: null };
  }
  if (found.A != null && found.B != null) return { winner: null };
  if (found.A != null) return { winner: "A" };
  if (found.B != null) return { winner: "B" };
  if (canA) return { next: "A" };
  if (canB) return { next: "B" };
  return { winner: null };
}
