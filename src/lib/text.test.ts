import assert from "node:assert/strict";
import { test } from "node:test";
import { caps, dayNumber, fold, groupDigits, initial, matches } from "./text.ts";

test("caps keeps the dotted İ", () => {
  assert.equal(caps("Günün oyunçusu"), "GÜNÜN OYUNÇUSU");
  assert.equal(caps("reytinq"), "REYTİNQ");
});

test("groupDigits", () => {
  assert.equal(groupDigits(1097), "1 097");
  assert.equal(groupDigits(998), "998");
  assert.equal(groupDigits(22000), "22 000");
});

test("dayNumber pads the day", () => {
  assert.equal(dayNumber(new Date(2026, 11, 3)), "03");
  assert.equal(dayNumber(new Date(2026, 11, 31)), "31");
});

test("initial", () => {
  assert.equal(initial("ilkin"), "İ");
  assert.equal(initial("  Kamran"), "K");
  assert.equal(initial(""), "?");
  assert.equal(initial(null), "?");
});

test("fold and matches handle Azerbaijani letters", () => {
  assert.equal(fold("Yüksək yoxsa Aşağı?"), "yuksek yoxsa asagi?");
  assert.equal(fold("İki hərf"), "iki herf");
  assert.ok(matches("yuksek", ["Yüksək yoxsa Aşağı?"]));
  assert.ok(matches("iki HƏRF", ["İki hərf", "Duel oyunu"]));
  assert.ok(matches("söz oyun", ["Futbol Wordle", "Söz oyunu"]));
  assert.ok(!matches("piramida", ["Futbol X0X"]));
  assert.ok(matches("  ", ["anything"]));
});

test("base64url for PKCE (RFC 7636 appendix B)", async () => {
  const { bytesToBase64Url, base64ToBase64Url } = await import("./text.ts");
  const bytes = new Uint8Array([
    116, 24, 223, 180, 151, 153, 224, 37, 79, 250, 96, 125, 216, 173, 187, 186, 22, 212, 37, 77, 105, 214, 191, 240,
    91, 88, 5, 88, 83, 132, 141, 121,
  ]);
  const verifier = bytesToBase64Url(bytes);
  assert.equal(verifier, "dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk");
  const { createHash } = await import("node:crypto");
  const challenge = base64ToBase64Url(createHash("sha256").update(verifier).digest("base64"));
  assert.equal(challenge, "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM");
  assert.equal(bytesToBase64Url(new Uint8Array([255])), "_w");
  assert.equal(bytesToBase64Url(new Uint8Array([255, 254])), "__4");
});

test("email and username checks", async () => {
  const { isEmail, isUsername } = await import("./text.ts");
  assert.ok(isEmail("ad@mail.com"));
  assert.ok(!isEmail("ad@mail"));
  assert.ok(isUsername("farid_10"));
  assert.ok(!isUsername("fa"));
  assert.ok(!isUsername("fərid"));
});
