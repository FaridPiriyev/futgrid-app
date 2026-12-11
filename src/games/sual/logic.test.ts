import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";
import { buildPuzzle, createGameData, entityIndex, seeded, verifyAnswer, type RawPlayer } from "../../core";
import { buildMatcher, gamesOf, layout, matchesOf } from "../lineups/logic";
import { GRIDS, photoPool, pointsFor, revealOrder } from "../sekil/logic";
import { searchEntities } from "../shared/search";
import { QUESTIONS, afterTurn, answerOf, entityQuestion, secretPool, type Item } from "./logic";

const raw = JSON.parse(
  gunzipSync(readFileSync(fileURLToPath(new URL("../../../assets/data/game-data.json.gz", import.meta.url).href))).toString(),
);
const data = createGameData(raw);
const messi = data.players.find((p) => p.name === "Lionel Messi") as RawPlayer;
const ask = (id: string, p = messi) => answerOf(QUESTIONS.get(id)!, p, data);

test("20 sual: answers about Messi, and unknown data is not counted", () => {
  assert.equal(ask("fw"), true);
  assert.equal(ask("gk"), false);
  assert.equal(ask("conmebol"), true);
  assert.equal(ask("uefa"), false);
  assert.equal(ask("ucl"), true);
  assert.equal(ask("wc"), true);
  assert.equal(ask("bdor"), true);
  assert.equal(ask("left"), true);
  assert.equal(ask("laliga"), true);
  assert.equal(ask("born2000"), false);
  assert.equal(answerOf(QUESTIONS.get("left")!, { ...messi, preferred_foot: undefined }, data), null);
  const barca = entityIndex(data).byKey.get("club:107")!;
  assert.equal(answerOf(entityQuestion(data, barca), messi, data), true);
  const brazil = searchEntities(data, "braziliya")[0]!;
  assert.equal(brazil.key, "country:BR");
  assert.equal(entityQuestion(data, brazil).text, "Braziliya futbolçusudur?");
  assert.equal(answerOf(entityQuestion(data, brazil), messi, data), false);
  for (const d of ["easy", "normal", "hard"] as const) assert.ok(secretPool(data, d, "all").every((p) => p.birth_date && p.position && p.nationality_code));
});

test("20 sual same screen: turns, last chance and the end", () => {
  const q = (answer: boolean | null): Item => ({ id: String(Math.random()), text: "?", answer, kind: "q" });
  const none = { A: null, B: null };
  assert.deepEqual(afterTurn("A", { A: [q(true)], B: [] }, none, 20), { next: "B" });
  assert.deepEqual(afterTurn("B", { A: [q(true)], B: [q(false)] }, none, 20), { next: "A" });
  assert.deepEqual(afterTurn("A", { A: [q(true)], B: [] }, { A: 1, B: null }, 20), { next: "B", lastChance: true });
  assert.deepEqual(afterTurn("B", { A: [q(true)], B: [q(true)] }, { A: 1, B: null }, 20), { winner: "A" });
  assert.deepEqual(afterTurn("B", { A: [q(true)], B: [q(true)] }, { A: 1, B: 1 }, 20), { winner: null });
  assert.deepEqual(afterTurn("B", { A: [q(true)], B: [q(true)] }, none, 1), { winner: null });
});

test("Kimdir bu?: every tile opens once, the face last; points go down", () => {
  for (const size of [16, 24]) {
    for (let s = 1; s <= 50; s++) {
      const order = revealOrder(size, seeded(s));
      assert.equal(new Set(order).size, size);
      const { cols, rows } = GRIDS[size]!;
      const last = order.at(-1)!;
      const r = Math.floor(last / cols);
      const c = last % cols;
      assert.ok(c >= 1 && c <= 2 && r >= 1 && r <= rows - 2, `centre last (${size})`);
    }
    assert.equal(pointsFor(size, 0), size + 1);
    assert.equal(pointsFor(size, size), 1);
  }
  assert.equal(photoPool(data, "easy", "all").length, 100);
  assert.ok(photoPool(data, "normal", "active").every((p) => p.is_active !== false && p.photo_url));
});

test("Heyəti xatırla: layout, names, nicknames, and the ranked answer verifies", () => {
  const matches = matchesOf(data);
  assert.ok(matches.length >= 10);
  const games = gamesOf(data, { decades: [], kinds: [] });
  for (const g of games) {
    const side = g.sides[0]!;
    assert.equal(layout(g.match[side]).length, 11);
    const match = buildMatcher(g.match, g.sides);
    g.match[side].players.forEach((p, i) => {
      const slot = match(p.name, new Set());
      assert.ok(slot && slot !== "many" && slot.index === i, `${g.key} ${p.name}`);
      for (const alias of p.aliases ?? []) {
        const hit = match(alias, new Set());
        assert.ok(hit && hit !== "many" && hit.index === i, `alias ${alias}`);
      }
    });
    const puzzle = buildPuzzle("lineups", data, 1, { matchId: g.match.id, side });
    g.match[side].players.forEach((p, round) => assert.ok(verifyAnswer("lineups", puzzle, { round, playerName: p.name })));
  }
  const bra = matches.find((m) => m.id === "bra-ger-2014")!;
  const m = buildMatcher(bra, ["away"]);
  const neuer = m("neuer", new Set());
  assert.ok(neuer && neuer !== "many" && bra.away.players[neuer.index]!.name.includes("Neuer"));
  assert.equal(m("zzzz", new Set()), null);
});
