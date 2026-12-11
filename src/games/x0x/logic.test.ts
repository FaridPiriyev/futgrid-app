import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";
import { buildPuzzle, createGameData, seedFrom, seeded, verifyAnswer } from "../../core";
import { buildPyramid, examplesForLevel, fits } from "../pyramid/logic";
import { catText, countryLabel } from "../shared/labels";
import { findByFullName } from "../shared/search";
import { examples, hasLetters, highlight, letterOptions } from "../twoLetters/logic";
import { cellAnswers, checkAnswer, dailyKey, emptyBoard, generateGrid, multipleChoice, winnerOf, type Cell } from "./logic";

const raw = JSON.parse(
  gunzipSync(readFileSync(fileURLToPath(new URL("../../../assets/data/game-data.json.gz", import.meta.url).href))).toString(),
);
const data = createGameData(raw);
const ALL = { club: true, country: true, trophy: true, coach: true };

test("X0X: the day's grid key is the site's, and the grid is the same every time", () => {
  const key = dailyKey("2026-12-11", "normal", ALL);
  assert.equal(key, "2026-12-11|all|normal|club,coach,country,trophy");
  const a = generateGrid(data, { difficulty: "normal", categories: ALL, random: seeded(seedFrom(key)) })!;
  const b = generateGrid(data, { difficulty: "normal", categories: ALL, random: seeded(seedFrom(key)) })!;
  assert.deepEqual([...a.rows, ...a.cols].map((c) => c.key), [...b.rows, ...b.cols].map((c) => c.key));
});

test("X0X ranked: every right answer of the server's grid verifies; used and wrong are refused", () => {
  for (const difficulty of ["easy", "normal", "hard"] as const) {
    for (let seed = 1; seed <= 15; seed++) {
      const puzzle = buildPuzzle("xox", data, seed, { difficulty, categories: ALL });
      const grid = puzzle.grid as NonNullable<ReturnType<typeof generateGrid>>;
      for (let cell = 0; cell < 9; cell++) {
        const answers = cellAnswers(data, grid, cell);
        assert.equal(answers.length, grid.answers[cell]);
        const p = answers[0]!;
        assert.ok(verifyAnswer("xox", puzzle, { round: cell, playerId: p.id }));
        assert.equal(checkAnswer(grid, cell, p, emptyBoard()), "ok");
        const board: Cell[] = emptyBoard();
        board[(cell + 1) % 9] = { mark: "solo", playerId: p.id, name: p.name };
        assert.equal(checkAnswer(grid, cell, p, board), "used");
        const choices = multipleChoice(data, grid, cell, emptyBoard(), seeded(seed));
        assert.equal(choices.length, 4);
        assert.equal(choices.filter((c) => checkAnswer(grid, cell, c, emptyBoard()) === "ok").length, 1);
      }
    }
  }
});

test("X0X: three in a row wins, a full board without one is a draw", () => {
  const X = { mark: "X" as const, playerId: 1, name: "a" };
  const O = { mark: "O" as const, playerId: 2, name: "b" };
  assert.deepEqual(winnerOf([X, X, X, null, null, null, null, null, null])?.line, [0, 1, 2]);
  assert.equal(winnerOf([O, null, X, null, O, X, null, null, O])?.mark, "O");
  assert.equal(winnerOf([X, O, X, X, O, O, O, X, X]), null);
});

test("labels: Azerbaijani names for countries and trophies", () => {
  assert.equal(countryLabel(data, "GB-ENG"), "İngiltərə");
  assert.equal(countryLabel(data, "US"), "ABŞ");
  const grid = generateGrid(data, { difficulty: "normal", categories: ALL, random: seeded(3) })!;
  for (const cat of [...grid.rows, ...grid.cols]) assert.ok(catText(data, cat).length > 1);
});

test("Piramida ranked: the app's levels are the server's, and examples fit and verify", () => {
  for (const difficulty of ["easy", "normal", "hard"] as const) {
    for (let seed = 1; seed <= 15; seed++) {
      const levels = buildPyramid(data, difficulty, seeded(seed))!;
      const puzzle = buildPuzzle("pyramid", data, seed, { difficulty });
      assert.deepEqual(levels.map((l) => [l.need, l.a.key, l.b.key]), (puzzle.levels as { need: number; a: string; b: string }[]).map((l) => [l.need, l.a, l.b]));
      levels.forEach((level, round) => {
        const ex = examplesForLevel(data, level, [], level.need);
        assert.equal(ex.length, level.need);
        for (const p of ex) {
          assert.ok(fits(level, p.id));
          assert.ok(verifyAnswer("pyramid", puzzle, { round, playerId: p.id }));
        }
      });
    }
  }
});

test("İki hərf: letters to pick, examples, highlighting, typed names", () => {
  const first = letterOptions(data, null, "normal");
  assert.ok(first.A && first.E);
  const second = letterOptions(data, "A", "normal");
  assert.equal(second.A, false);
  for (const p of examples(data, "K", "Z")) assert.ok(hasLetters(data, p, "K", "Z"));
  assert.deepEqual(
    highlight("Mbappé", "E", "M").map((c) => c.mark),
    ["b", null, null, null, null, "a"],
  );
  assert.equal(findByFullName(data, "messi")[0]?.name, "Lionel Messi");
  assert.equal(findByFullName(data, "Lionel Messi")[0]?.name, "Lionel Messi");
  assert.ok(findByFullName(data, "mbappe").some((p) => p.name === "Kylian Mbappé"));
  assert.equal(findByFullName(data, "lewandowsky")[0]?.name, "Robert Lewandowski");
  assert.equal(findByFullName(data, "zz").length, 0);
});
