import type { Category, Entity, GameData } from "../../core";

/**
 * Azerbaijani names for what game-core labels in English (the server's language): countries,
 * trophies, coaches. Same words as the site (lib/games/x0xCategories.js, Azerbaijani).
 * No React Native imports, so `npm test` runs it on plain Node.
 */

const SPECIAL_COUNTRIES: Record<string, string> = {
  "GB-ENG": "İngiltərə",
  "GB-SCT": "Şotlandiya",
  "GB-WLS": "Uels",
  "GB-NIR": "Şimali İrlandiya",
};

export function countryLabel(data: GameData, code: string): string {
  const special = SPECIAL_COUNTRIES[code];
  if (special) return special;
  const info = data.countriesByCode.get(code);
  return String(info?.name ?? info?.name_en ?? code);
}

/** Flag emoji, or "" for England/Scotland/Wales (no emoji on Android). */
export function countryEmoji(data: GameData, code: string): string {
  if (code.includes("-")) return "";
  return String(data.countriesByCode.get(code)?.flag ?? "");
}

const TROPHY: Record<string, string> = {
  ucl: "Çempionlar Liqası",
  world_cup: "Dünya Kuboku",
  euro: "Avropa Çempionatı",
  copa_america: "Kopa Amerika",
  ballon_dor: "Qızıl Top",
  premier_league: "Premyer Liqa",
  la_liga: "La Liga",
  bundesliga: "Bundesliqa",
  serie_a: "Serie A",
  ligue_1: "Liqa 1",
  europa_league: "Avropa Liqası",
  club_world_cup: "Klub Dünya Kuboku",
  uefa_super_cup: "UEFA Superkuboku",
  nations_league: "Millətlər Liqası",
  golden_boy: "Qızıl Oğlan",
  eredivisie: "Eredivisie",
  primeira_liga: "Primeyra Liqa",
  conference_league: "Konfrans Liqası",
  fa_cup: "İngiltərə Kuboku",
  copa_del_rey: "İspaniya Kuboku",
  dfb_pokal: "Almaniya Kuboku",
  coppa_italia: "İtaliya Kuboku",
  coupe_de_france: "Fransa Kuboku",
  super_lig: "Süper Liq",
  scottish_premiership: "Şotlandiya çempionatı",
  saudi_pro_league: "Səudiyyə Pro Liqası",
  mls_cup: "MLS Kuboku",
  golden_shoe: "Qızıl Buts",
};

/** The name shown on a category (header of an X0X row or column). */
export function catLabel(data: GameData, cat: Category | Entity): string {
  if (cat.type === "country" && cat.code) return countryLabel(data, cat.code);
  if (cat.type === "trophy") return TROPHY[(cat as Category).trophyId ?? ""] ?? cat.label;
  return cat.label;
}

/** The small line under it: "qalibi", "2 dəfə qalib", "ilə işləyib". */
export function catSub(cat: Category | Entity): string | null {
  if (cat.type === "trophy") {
    const min = (cat as Category).min ?? 1;
    return min > 1 ? `${min} dəfə qalib` : "qalibi";
  }
  if (cat.type === "coach") return "ilə işləyib";
  return null;
}

/** One line for the answer box: "Real Madrid × Qızıl Top qalibi" (the site's catText). */
export function catText(data: GameData, cat: Category | Entity): string {
  const label = catLabel(data, cat);
  if (cat.type === "trophy") {
    const min = (cat as Category).min ?? 1;
    return min > 1 ? `${label} (${min}+ dəfə)` : `${label} qalibi`;
  }
  const sub = catSub(cat);
  return sub ? `${label} (${sub})` : label;
}

const AZ_MONTHS = ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avqust", "sentyabr", "oktyabr", "noyabr", "dekabr"];

/** "11 dekabr" for a "2026-12-11" key. */
export function dayLabel(key: string): string {
  const [, month, day] = key.split("-").map(Number);
  return `${day} ${AZ_MONTHS[(month ?? 1) - 1]}`;
}
