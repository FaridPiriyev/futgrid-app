import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";
import { buildPuzzle, createGameData, seeded, verifyAnswer, type RawPlayer } from "../../core";
import {
  buildPool,
  euro,
  firstRound,
  isCorrect,
  lineAnswer,
  lineRecent,
  pickChallenger,
  pickLine,
  rankedPairs,
  valueOf,
} from "./logic";

const player = (id: number, amount: number, extra: Partial<RawPlayer> = {}) =>
  ({ id, name: `P${id}`, market_value: { amount_eur: amount }, ...extra }) as RawPlayer;

test("values print like the site", () => {
  assert.equal(euro(110e6), "€110m");
  assert.equal(euro(8.5e6), "€8.5m");
  assert.equal(euro(12.4e6), "€12m");
  assert.equal(euro(750e3), "€750k");
  assert.equal(euro(0), "€0");
});

test("retired players have no value", () => {
  assert.equal(valueOf(player(1, 5e6, { is_active: false })), undefined);
  assert.equal(valueOf(player(1, 5e6)), 5e6);
});

test("higher, lower and equal", () => {
  const a = player(1, 50e6);
  assert.equal(isCorrect(a, player(2, 80e6), "up"), true);
  assert.equal(isCorrect(a, player(2, 80e6), "down"), false);
  assert.equal(isCorrect(a, player(2, 20e6), "down"), true);
  assert.equal(isCorrect(a, player(2, 50e6), "down"), true); // equal counts either way
  assert.equal(lineAnswer(a, 50e6), "equal");
  assert.equal(lineAnswer(a, 45e6), "up");
  assert.equal(lineAnswer(a, 60e6), "down");
});

test("line mode keeps the newest 40 after 60", () => {
  let recent = new Set<number>();
  for (let id = 1; id <= 61; id++) recent = lineRecent(recent, id);
  assert.equal(recent.size, 40);
  assert.ok(recent.has(61) && !recent.has(21) && recent.has(22));
});

// The game data shipped in the app.
const raw = JSON.parse(gunzipSync(readFileSync(fileURLToPath(new URL("../../../assets/data/game-data.json.gz", import.meta.url).href))).toString());
const data = createGameData(raw);

test("pools and pairs come from players with a value", () => {
  for (const difficulty of ["easy", "normal", "hard"] as const) {
    const pool = buildPool(data, difficulty);
    assert.ok(pool.length > 100, difficulty);
    const random = seeded(42);
    const first = firstRound(pool, random);
    assert.ok(first && first.a.id !== first.b.id);
    const next = pickChallenger(pool, first.b, 1, new Set([first.a.id, first.b.id]), random);
    assert.ok(next && next.id !== first.b.id && (valueOf(next) ?? 0) > 0);
    assert.ok(pickLine(first.a, random) > 0);
  }
});

test("ranked pairs are the server's: right answers verify", () => {
  for (let seed = 1; seed <= 30; seed++) {
    const puzzle = buildPuzzle("higherLower", data, seed, { difficulty: "normal", rounds: 20 });
    const pairs = rankedPairs(data, puzzle.sequence as { aId: number; bId: number }[]);
    assert.equal(pairs.length, (puzzle.sequence as unknown[]).length);
    pairs.forEach(({ a, b }, round) => {
      const direction = (valueOf(b) ?? 0) >= (valueOf(a) ?? 0) ? "up" : "down";
      assert.ok(isCorrect(a, b, direction));
      assert.ok(verifyAnswer("higherLower", puzzle, { round, direction }));
    });
  }
});
