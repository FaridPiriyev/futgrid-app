import assert from "node:assert/strict";
import test from "node:test";
import { bestStreakOf, dayKey, streakOf } from "./streak.ts";

const at = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d, 12);
};

test("dayKey is local and zero padded", () => {
  assert.equal(dayKey(at("2026-01-05")), "2026-01-05");
});

test("streak counts back from today", () => {
  assert.equal(streakOf(["2026-12-10", "2026-12-11", "2026-12-12"], at("2026-12-12")), 3);
});

test("streak survives until the end of the next day", () => {
  assert.equal(streakOf(["2026-12-10", "2026-12-11"], at("2026-12-12")), 2);
  assert.equal(streakOf(["2026-12-10", "2026-12-11"], at("2026-12-13")), 0);
});

test("streak crosses month and year borders", () => {
  assert.equal(streakOf(["2026-12-30", "2026-12-31", "2027-01-01"], at("2027-01-01")), 3);
});

test("no days, no streak", () => {
  assert.equal(streakOf([], at("2026-12-12")), 0);
  assert.equal(bestStreakOf([]), 0);
});

test("best streak finds the longest run", () => {
  assert.equal(bestStreakOf(["2026-12-01", "2026-12-02", "2026-12-05", "2026-12-06", "2026-12-07"]), 3);
});
