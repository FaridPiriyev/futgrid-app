import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";
import { buildPuzzle, createGameData, isCommon, seeded, verifyAnswer } from "../../core";
import { photoIndex, pick, pairOf, standings, startBracket } from "../goat/logic";
import { GOAT_PLAYERS } from "../goat/players";
import { randomPair } from "../ortaq/logic";
import { datasetFor } from "../shared/era";
import { buildCombos, isComplete, newLineup, place, spin, teamScore } from "../ultimate/logic";
import { BUDGET, DEFAULT_FORMATION, FREE_FORMATION, buildPool, canBid, newGame, passLot, placeBid, teamStrength, tick, validFormation } from "./logic";

const raw = JSON.parse(gunzipSync(readFileSync(fileURLToPath(new URL("../../../assets/data/game-data.json.gz", import.meta.url).href))).toString());
const data = createGameData(raw);

test("Ortaq oyunçu: pairs have common players, a club comes first, the ranked pairs verify", () => {
  for (const era of ["active", "all"]) {
    const d = datasetFor(data, era);
    for (const difficulty of ["easy", "normal", "hard"]) {
      const avoid = new Set<string>();
      for (let i = 0; i < 10; i++) {
        const pair = randomPair(d, { difficulty, random: seeded(i + 1), avoid })!;
        assert.ok(pair, `${era} ${difficulty}`);
        assert.ok(pair.a.type === "club" || pair.b.type === "club");
        assert.notEqual(pair.a.key, pair.b.key);
        assert.ok(!avoid.has(pair.key));
        avoid.add(pair.key);
        assert.ok(pair.answers >= 1);
      }
    }
  }
  assert.ok(datasetFor(data, "active").players.every((p) => p.is_active !== false));
  const puzzle = buildPuzzle("orta", data, 42, { difficulty: "normal", rounds: 10 });
  const pairs = puzzle.pairs as { a: { ids: Set<number> }; b: { ids: Set<number> } }[];
  pairs.forEach((pair, round) => {
    const id = [...pair.a.ids].find((x) => pair.b.ids.has(x))!;
    assert.ok(isCommon(pair.a as never, pair.b as never, data.playersById.get(id)!));
    assert.ok(verifyAnswer("orta", puzzle, { round, playerId: id }));
  });
});

test("Açıq Artırma: every game ends with 5 players each and money never below zero", () => {
  for (const formation of [DEFAULT_FORMATION, FREE_FORMATION, { GK: 1, DF: 3, MF: 0, FW: 1 }]) {
    assert.ok(validFormation(formation));
    for (const mystery of [false, true]) {
      const pool = buildPool(data, "stars", { mystery });
      const r = seeded(7);
      let now = 0;
      let s = newGame(pool, r, now, 10_000, formation);
      for (let i = 0; i < 2000 && s.phase !== "done"; i++) {
        if (canBid(s, "A")) s = placeBid(s, "A", 1, now, 10_000);
        else if (canBid(s, "B") && r() < 0.6) s = placeBid(s, "B", 2, now, 10_000);
        else s = passLot(s, "B");
        now += 4000;
        s = tick(s, pool, r, now, 10_000);
      }
      assert.equal(s.phase, "done");
      for (const side of ["A", "B"] as const) {
        assert.equal(s.teams[side].slots.filter((x) => x.pick).length, 5);
        assert.ok(s.teams[side].money >= 0 && s.teams[side].money <= BUDGET);
        const res = teamStrength(s.teams[side], data);
        assert.ok(res.chem <= 20 && res.total === res.ratings + res.chem);
      }
    }
  }
});

test("Tarixin ən yaxşısı: a bracket ends with one champion; every legend has a photo to try", () => {
  for (const size of [16, 32, 64, 128]) {
    let s = startBracket(size, seeded(size));
    let picks = 0;
    while (!s.champion) {
      s = pick(s, pairOf(s)[picks % 2]!);
      picks++;
    }
    assert.equal(picks, size - 1);
    const r = standings(s, size);
    assert.equal(r.final.length, 1);
    assert.equal(r.semi.length, 2);
    assert.equal(r.quarter.length, 4);
  }
  const photos = photoIndex(data);
  assert.ok(GOAT_PLAYERS.every((g) => (photos.get(g.id) ?? []).length > 0));
});

test("Ultimate 11: combos on every level, 11 rounds fill the team, the score stays in range", () => {
  for (const difficulty of ["easy", "normal", "hard"]) {
    const combos = buildCombos(data, difficulty);
    assert.ok(combos.length > 100, difficulty);
    assert.ok(combos.some((c) => c.legend));
    for (const formation of ["4-3-3", "4-4-2", "3-5-2"]) {
      const random = seeded(formation.length + difficulty.length);
      let lineup = newLineup(formation);
      const seen = new Set<string>();
      for (let i = 0; i < 11; i++) {
        const round = spin(combos, lineup, random, { avoid: seen }) ?? spin(combos, lineup, random)!;
        seen.add(round.combo.key);
        assert.ok(round.options.length >= 1);
        lineup = place(lineup, round.options[0]!, round.combo);
      }
      assert.ok(isComplete(lineup), `${difficulty} ${formation}`);
      const score = teamScore(lineup);
      assert.ok(score.overall >= 50 && score.overall <= 99 && score.chem <= 5);
    }
  }
});
