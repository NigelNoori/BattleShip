import assert from "node:assert/strict";
import { test } from "node:test";
import { chooseShot, parseBoard } from "../src/ai.js";

const board = (...rows) => parseBoard(rows);
const empty = board("~ ~ ~ ~ ~", "~ ~ ~ ~ ~", "~ ~ ~ ~ ~", "~ ~ ~ ~ ~", "~ ~ ~ ~ ~");

test("parseBoard splits rows into cells", () => {
  assert.deepEqual(board("~ S X", "O ~ ~"), [["~", "S", "X"], ["O", "~", "~"]]);
});

test("center strategy opens in the middle", () => {
  assert.deepEqual(chooseShot("center", empty), { row: 2, col: 2 });
});

test("sweep strategy scans row by row on a checkerboard", () => {
  assert.deepEqual(chooseShot("sweep", empty), { row: 0, col: 0 });
  const after = board("O ~ ~ ~ ~", "~ ~ ~ ~ ~", "~ ~ ~ ~ ~", "~ ~ ~ ~ ~", "~ ~ ~ ~ ~");
  assert.deepEqual(chooseShot("sweep", after), { row: 0, col: 2 });
});

test("random strategy never repeats a shot", () => {
  const grid = board("O O O O O", "O O O O O", "O O ~ O O", "O O O O O", "O O O O O");
  for (let i = 0; i < 20; i += 1) assert.deepEqual(chooseShot("random", grid), { row: 2, col: 2 });
});

test("random strategy is driven by the injected rng", () => {
  assert.deepEqual(chooseShot("random", empty, () => 0), { row: 0, col: 0 });
  assert.deepEqual(chooseShot("random", empty, () => 0.999), { row: 4, col: 4 });
});

test("center and sweep finish off a damaged ship before searching again", () => {
  const grid = board("~ ~ ~ ~ ~", "~ ~ ~ ~ ~", "~ ~ X ~ ~", "~ ~ ~ ~ ~", "~ ~ ~ ~ ~");
  for (const strategy of ["center", "sweep"]) {
    const { row, col } = chooseShot(strategy, grid);
    assert.equal(Math.abs(row - 2) + Math.abs(col - 2), 1, `${strategy} should shoot next to the hit`);
  }
});

test("returns null when the board is exhausted", () => {
  assert.equal(chooseShot("center", board("X O", "O O")), null);
});

test("rejects unknown strategies", () => {
  assert.throws(() => chooseShot("psychic", empty), RangeError);
});
