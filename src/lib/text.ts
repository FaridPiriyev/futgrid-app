/**
 * Small text helpers. No React Native imports here, so `npm test` runs them on plain Node.
 */

/** Uppercase that keeps the Azerbaijani dotted İ (plain toUpperCase turns i into I). */
export function caps(text: string): string {
  return text.replace(/i/g, "İ").toUpperCase();
}

/** 1097 → "1 097", the way the site prints ratings. */
export function groupDigits(n: number): string {
  return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
}

/** "Günün oyunçusu #03": the site numbers the daily puzzle by the day of the month. */
export function dayNumber(date: Date = new Date()): string {
  return String(date.getDate()).padStart(2, "0");
}

/** First letter of a name for an avatar circle. */
export function initial(name: string | null | undefined): string {
  const first = (name ?? "").trim().charAt(0);
  return first ? caps(first) : "?";
}

/** Lowercase, Azerbaijani letters folded to Latin, accents removed: "Ə" and "e" match. */
export function fold(text: string): string {
  return text
    .replace(/İ/g, "i")
    .replace(/I/g, "ı")
    .toLowerCase()
    .replace(/ə/g, "e")
    .replace(/ı/g, "i")
    .replace(/ş/g, "s")
    .replace(/ç/g, "c")
    .replace(/ğ/g, "g")
    .replace(/ö/g, "o")
    .replace(/ü/g, "u")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .trim();
}

/** True when every word of the query appears in one of the fields. */
export function matches(query: string, fields: string[]): boolean {
  const words = fold(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const hay = fields.map(fold).join(" ");
  return words.every((w) => hay.includes(w));
}

// ---- sign-in helpers --------------------------------------------------------------------------
const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

/** Bytes → base64url without padding (PKCE verifier). */
export function bytesToBase64Url(bytes: Uint8Array): string {
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i] ?? 0;
    const b = bytes[i + 1];
    const c = bytes[i + 2];
    const n = (a << 16) | ((b ?? 0) << 8) | (c ?? 0);
    out += B64[(n >> 18) & 63]! + B64[(n >> 12) & 63]!;
    if (b !== undefined) out += B64[(n >> 6) & 63]!;
    if (c !== undefined) out += B64[n & 63]!;
  }
  return out;
}

/** Standard base64 (what expo-crypto returns) → base64url without padding (PKCE challenge). */
export function base64ToBase64Url(base64: string): string {
  return base64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** Same rules as the server (backend/src/modules/auth/schemas.ts). */
export const isEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
export const isUsername = (value: string) => /^[A-Za-z0-9_]{3,20}$/.test(value.trim());
