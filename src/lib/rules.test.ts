import { test } from "node:test";
import assert from "node:assert/strict";
import {
  buildSearch,
  caps,
  completedLine,
  evaluate,
  isUnlocked,
  lineStillPossible,
  money,
  nextLevel,
  norm,
  sameOrder,
  searchPlayers,
  starsFromLives,
  wordleStars,
  type IndexedPlayer,
} from "./rules.ts";

test("norm matches the site", () => {
  assert.equal(norm("Luka Modrić"), "luka modric");
  assert.equal(norm("Ərəb  Əliyev"), "ereb eliyev");
  assert.equal(norm("Ødegaard"), "odegaard");
});

test("search by word starts, best-known first", () => {
  const index = buildSearch([
    [1, "Cristiano Ronaldo", "PT"],
    [2, "Ronaldo", "BR", ["Ronaldo Nazário"]],
    [3, "Lionel Messi", "AR"],
  ] satisfies IndexedPlayer[]);
  assert.deepEqual(searchPlayers(index, "ronal").map((e) => e.id), [1, 2]);
  assert.deepEqual(searchPlayers(index, "c ron").map((e) => e.id), [1]);
  assert.deepEqual(searchPlayers(index, "nazar").map((e) => e.id), [2]);
  assert.deepEqual(searchPlayers(index, "m"), []);
});

test("wordle colours handle repeated letters", () => {
  assert.deepEqual(evaluate("messi", "messi"), ["hit", "hit", "hit", "hit", "hit"]);
  assert.deepEqual(evaluate("sssss", "messi"), ["miss", "miss", "hit", "hit", "miss"]);
  assert.deepEqual(evaluate("imess", "messi"), ["near", "near", "near", "hit", "near"]);
});

test("stars and unlocking", () => {
  assert.equal(starsFromLives(3), 3);
  assert.equal(starsFromLives(1), 1);
  assert.equal(wordleStars(2), 3);
  assert.equal(wordleStars(5), 2);
  assert.equal(wordleStars(6), 1);
  assert.equal(isUnlocked({}, 1), true);
  assert.equal(isUnlocked({}, 2), false);
  assert.equal(isUnlocked({ "1": 2 }, 2), true);
  assert.equal(nextLevel({ "1": 3, "2": 1 }, 60), 3);
  assert.equal(nextLevel(undefined, 60), 1);
});

test("club order compares names in order", () => {
  assert.equal(sameOrder(["A", "B", "A"], ["A", "B", "A"]), true);
  assert.equal(sameOrder(["B", "A", "A"], ["A", "B", "A"]), false);
});

test("x0x lines", () => {
  assert.deepEqual(completedLine(new Set([0, 4, 8])), [0, 4, 8]);
  assert.equal(completedLine(new Set([0, 1, 5])), null);
  assert.equal(lineStillPossible(new Set([0, 4])), true);
  assert.equal(lineStillPossible(new Set([0, 4, 8])), false);
  assert.equal(lineStillPossible(new Set([1, 3, 4, 5, 7])), false);
});

test("caps keeps the dotted İ", () => {
  assert.equal(caps("Bilik"), "BİLİK");
  assert.equal(caps("Yüksək yoxsa aşağı"), "YÜKSƏK YOXSA AŞAĞI");
  assert.equal(caps("Qızıl"), "QIZIL");
});

test("money", () => {
  assert.equal(money(85_000_000), "€85 mln");
  assert.equal(money(2_500_000), "€2.5 mln");
  assert.equal(money(750_000), "€750 min");
});
