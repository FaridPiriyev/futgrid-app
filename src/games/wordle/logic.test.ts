import assert from "node:assert/strict";
import { test } from "node:test";
import { clock, formatDay, guessError, isSolved, keyStates, msUntilNextBakuDay, shareText, type Row } from "./logic.ts";

const rows: Row[] = [
  { word: "messi", marks: ["miss", "near", "miss", "miss", "hit"] },
  { word: "eneri", marks: ["near", "miss", "hit", "miss", "hit"] },
];

test("keyboard keeps the best colour of each letter", () => {
  const keys = keyStates(rows);
  assert.equal(keys.e, "hit"); // near in "messi", green in "eneri": green wins
  assert.equal(keys.s, "miss");
  assert.equal(keys.i, "hit");
  assert.equal(keys.m, "miss");
  assert.equal(keys.r, "miss");
  assert.equal(keys.n, "miss");
});

test("solved only when a whole row is green", () => {
  assert.equal(isSolved(rows), false);
  assert.equal(isSolved([...rows, { word: "salah", marks: ["hit", "hit", "hit", "hit", "hit"] }]), true);
});

test("share text has squares, no letters", () => {
  const text = shareText(rows, false, "2026-12-04", "normal");
  assert.equal(text.split("\n")[0], "FutGrid Wordle · 4 dekabr · Normal · X/6");
  assert.equal(text.split("\n")[1], "⬛🟨⬛⬛🟩");
  assert.ok(!/messi/.test(text));
});

test("next word at midnight in Baku", () => {
  // 2026-12-04 19:59:30 UTC = 23:59:30 in Baku → 30 s left
  assert.equal(msUntilNextBakuDay(Date.UTC(2026, 11, 4, 19, 59, 30)), 30_000);
  // 2026-12-04 20:00:00 UTC = 00:00 in Baku → a full day
  assert.equal(msUntilNextBakuDay(Date.UTC(2026, 11, 4, 20, 0, 0)), 24 * 3600 * 1000);
  assert.equal(clock(3_725_000), "01:02:05");
});

test("dates and errors", () => {
  assert.equal(formatDay("2026-01-09"), "9 yanvar");
  assert.equal(guessError("INVALID_RESULT", ["not_in_dictionary"], ""), "Bu söz futbolçu adları arasında yoxdur");
  assert.equal(guessError("NETWORK", [], "İnternet yoxdur"), "İnternet yoxdur");
});

test("offline daily word: Baku date and the server's pick", async () => {
  const { bakuDateKey, offlineDailyWord } = await import("./logic");
  const { createGameData } = await import("../../core");
  const { readFileSync } = await import("node:fs");
  const { gunzipSync } = await import("node:zlib");
  const { fileURLToPath } = await import("node:url");
  assert.equal(bakuDateKey(Date.parse("2026-12-11T20:30:00Z")), "2026-12-12");
  assert.equal(bakuDateKey(Date.parse("2026-12-11T19:30:00Z")), "2026-12-11");
  const raw = JSON.parse(gunzipSync(readFileSync(fileURLToPath(new URL("../../../assets/data/game-data.json.gz", import.meta.url).href))).toString());
  const data = createGameData(raw);
  for (const difficulty of ["easy", "normal", "hard"] as const) {
    const word = offlineDailyWord(data, difficulty, "2026-12-11");
    assert.ok(word && /^[a-z]{4,8}$/.test(word), `${difficulty}: ${word}`);
    assert.equal(offlineDailyWord(data, difficulty, "2026-12-11"), word);
  }
});
