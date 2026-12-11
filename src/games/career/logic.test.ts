import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";
import { buildPuzzle, createGameData, scoreResult, seeded, verifyAnswer, type RawPlayer } from "../../core";
import { checkGuess, newSet } from "../fiveClubs/logic";
import { searchClubs, searchPlayers } from "../shared/search";
import { birthDate, careerPath, checkClub, initialsOf, nextEmpty, pathKey, roundPoints } from "./logic";

const raw = JSON.parse(
  gunzipSync(readFileSync(fileURLToPath(new URL("../../../assets/data/game-data.json.gz", import.meta.url).href))).toString(),
);
const data = createGameData(raw);
const byName = (name: string) => data.players.find((p) => p.name === name) as RawPlayer;

test("career path with years, like the site", () => {
  const path = careerPath(data, byName("Lionel Messi"));
  assert.deepEqual(
    path.map((s) => [s.club.name, s.years]),
    [
      ["FC Barcelona", "2005–2021"],
      ["Paris Saint-Germain", "2021–2023"],
      ["Inter Miami CF", "2023–indi"],
    ],
  );
});

test("hints and points", () => {
  assert.equal(birthDate("1987-06-24"), "24.06.1987");
  assert.equal(birthDate("1987"), "1987");
  assert.equal(birthDate(undefined), "—");
  assert.equal(initialsOf("Lionel Messi"), "L. M.");
  assert.deepEqual([0, 1, 2, 3, 4].map(roundPoints), [3, 2, 1, 1, 1]);
});

test("ranked Karyera yolu: the round's player verifies, a player with the same path counts on screen", () => {
  for (const difficulty of ["easy", "normal", "hard"] as const) {
    for (let seed = 1; seed <= 20; seed++) {
      const puzzle = buildPuzzle("career", data, seed, { difficulty });
      const targets = puzzle.targets as { playerId: number; path: number[] }[];
      assert.equal(targets.length, 10);
      targets.forEach((t, round) => {
        const player = data.playersById.get(t.playerId)!;
        assert.ok(verifyAnswer("career", puzzle, { round, playerId: t.playerId }));
        assert.equal(pathKey(data, player), t.path.join(">"));
        assert.deepEqual(careerPath(data, player).map((s) => s.club.id), t.path);
      });
    }
  }
});

test("ranked Klubları sırala: the boxes the app sends are the server's path", () => {
  for (const difficulty of ["easy", "normal", "hard"] as const) {
    for (let seed = 1; seed <= 20; seed++) {
      const puzzle = buildPuzzle("clubOrder", data, seed, { difficulty });
      const targets = puzzle.targets as { playerId: number; path: number[] }[];
      const answers = targets.map((t, round) => ({
        round,
        clubIds: careerPath(data, data.playersById.get(t.playerId)!).map((s) => s.club.id),
      }));
      answers.forEach((a) => assert.ok(verifyAnswer("clubOrder", puzzle, a)));
      assert.equal(scoreResult("clubOrder", puzzle, answers).score, 1);
      // A box left empty is sent as -1 and only that box is lost.
      const partial = answers.map((a) => ({ ...a, clubIds: a.clubIds.map((id, i) => (i === 0 ? -1 : id)) }));
      assert.ok(scoreResult("clubOrder", puzzle, partial).score < 1);
    }
  }
});

test("club boxes: right box, another box, placed, not in the career", () => {
  const path = careerPath(data, byName("Lionel Messi"));
  assert.equal(checkClub(path, [false, false, false], 0, path[0]!.club.id), "hit");
  assert.equal(checkClub(path, [false, false, false], 0, path[1]!.club.id), "elsewhere");
  assert.equal(checkClub(path, [false, true, false], 0, path[1]!.club.id), "used");
  assert.equal(checkClub(path, [false, false, false], 0, -5), "miss");
  assert.equal(nextEmpty([true, false, true], 2), 1);
  assert.equal(nextEmpty([true, true, true], 0), null);
});

test("ranked 5 klub: every listed answer verifies and the guess check follows the site", () => {
  for (const difficulty of ["easy", "normal", "hard"] as const) {
    for (let seed = 1; seed <= 10; seed++) {
      const puzzle = buildPuzzle("fiveClubs", data, seed, { difficulty });
      const set = newSet(data, difficulty, seeded(seed))!;
      assert.deepEqual(set.clubs.map((c) => c.id), (puzzle.clubs as { id: number }[]).map((c) => c.id));
      assert.ok(set.answers.length > 0);
      for (const a of set.answers.slice(0, 10)) {
        assert.ok(verifyAnswer("fiveClubs", puzzle, { playerId: a.player.id }));
        const shared = set.clubs.filter((c) => a.player.club_history?.includes(c.id));
        assert.equal(shared.length, a.count);
        assert.deepEqual(checkGuess(shared, new Set(), a.player, set.clubs), { ok: true, clubs: shared });
        assert.equal(checkGuess(shared.slice(0, 1), new Set(), a.player, set.clubs).ok, false);
        assert.equal(checkGuess(shared, new Set([a.player.id]), a.player, set.clubs).ok, false);
      }
    }
  }
});

test("search finds players and clubs by any part of the name", () => {
  assert.equal(searchPlayers(data, "messi")[0]?.name, "Lionel Messi");
  assert.equal(searchPlayers(data, "Müller")[0]?.name, searchPlayers(data, "muller")[0]?.name);
  assert.equal(searchPlayers(data, "m").length, 0);
  assert.equal(searchClubs(data, "real madrid")[0]?.name, "Real Madrid");
  assert.ok(searchClubs(data, "barc").some((c) => c.name === "FC Barcelona"));
});
