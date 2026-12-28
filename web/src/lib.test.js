import assert from "node:assert/strict";
import { test } from "node:test";
import { autoPlace, canPlace, expandFleet, fleetCells, maskShips, parseBoard, shipCells, spentBudget, withShip } from "./lib.js";

const empty = () => parseBoard(Array(5).fill("~ ~ ~ ~ ~"));
const catalog = [
  { name: "Patrol", size: 2, cost: 2 },
  { name: "Carrier", size: 5, cost: 8 },
];

test("shipCells follows the orientation", () => {
  assert.deepEqual(shipCells(1, 1, 3, "H").map((c) => [c.row, c.col]), [[1, 1], [1, 2], [1, 3]]);
  assert.deepEqual(shipCells(1, 1, 2, "V").map((c) => [c.row, c.col]), [[1, 1], [2, 1]]);
});

test("canPlace rejects ships off the board or on top of another ship", () => {
  assert.equal(canPlace(empty(), 0, 3, 3, "H"), false);
  assert.equal(canPlace(empty(), 4, 0, 2, "V"), false);
  assert.equal(canPlace(empty(), 0, 0, 5, "H"), true);
  assert.equal(canPlace(withShip(empty(), 2, 0, 2, "H"), 1, 1, 3, "V"), false);
});

test("autoPlace fits a whole fleet without overlaps, for any seed", () => {
  const fleet = [{ name: "Carrier", size: 5 }, { name: "Destroyer", size: 3 }, { name: "Patrol", size: 2 }];
  for (let i = 0; i < 50; i += 1) {
    const placements = autoPlace(fleet);
    assert.ok(placements, "a placement should exist");
    const cells = placements.flatMap((p) => shipCells(p.row, p.col, p.size, p.orientation).map((c) => `${c.row},${c.col}`));
    assert.equal(new Set(cells).size, fleetCells(fleet));
    assert.ok(cells.every((key) => key.split(",").every((n) => n >= 0 && n < 5)));
  }
});

test("autoPlace gives up on an impossible fleet", () => {
  assert.equal(autoPlace(Array(6).fill({ name: "Carrier", size: 5 })), null);
});

test("fleet helpers use the catalog", () => {
  const picked = { Patrol: 2, Carrier: 1 };
  assert.equal(spentBudget(catalog, picked), 12);
  assert.deepEqual(expandFleet(catalog, picked).map((s) => s.name), ["Patrol", "Patrol", "Carrier"]);
});

test("maskShips hides hulls but keeps hits and misses", () => {
  assert.deepEqual(maskShips([["S", "X", "O", "~"]]), [["~", "X", "O", "~"]]);
});
