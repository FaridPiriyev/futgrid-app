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
