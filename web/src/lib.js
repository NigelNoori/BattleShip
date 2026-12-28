// Pure helpers shared by the components (and unit tested without a browser).

export const BOARD_SIZE = 5; // the C++ game server uses a fixed 5x5 board
export const STRATEGIES = ["random", "center", "sweep"];
export const FLEET_BUDGET_CELLS = 10; // keeps a fleet placeable on a 5x5 board

/** Turn the server's "~ S X O ~" strings into a 2D array of cells. */
export const parseBoard = (rows) => rows.map((line) => line.trim().split(/\s+/));

/** Cells covered by a ship starting at (row, col). */
export function shipCells(row, col, size, orientation) {
  return Array.from({ length: size }, (_, i) => ({
    row: orientation === "V" ? row + i : row,
    col: orientation === "H" ? col + i : col,
  }));
}

/** True when the ship fits on the board and only covers open water. */
export function canPlace(grid, row, col, size, orientation) {
  return shipCells(row, col, size, orientation).every(
    (c) => grid[c.row] !== undefined && grid[c.row][c.col] === "~",
  );
}

/** Mark the ship on a copy of the grid. */
export function withShip(grid, row, col, size, orientation) {
  const next = grid.map((line) => [...line]);
  for (const c of shipCells(row, col, size, orientation)) next[c.row][c.col] = "S";
  return next;
}

/** Random legal placements for every ship, or null if none was found. */
export function autoPlace(ships, size = BOARD_SIZE, rng = Math.random) {
  for (let attempt = 0; attempt < 200; attempt += 1) {
    let grid = Array.from({ length: size }, () => Array(size).fill("~"));
    const placements = [];
    let ok = true;
    for (const ship of [...ships].sort((a, b) => b.size - a.size)) {
      const options = [];
      for (let row = 0; row < size; row += 1) {
        for (let col = 0; col < size; col += 1) {
          for (const orientation of ["H", "V"]) {
            if (canPlace(grid, row, col, ship.size, orientation)) options.push({ row, col, orientation });
          }
        }
      }
      if (options.length === 0) {
        ok = false;
        break;
      }
      const spot = options[Math.floor(rng() * options.length)];
      grid = withShip(grid, spot.row, spot.col, ship.size, spot.orientation);
      placements.push({ name: ship.name, size: ship.size, ...spot });
    }
    if (ok) return placements;
  }
  return null;
}

/** Total hull cells of a fleet. */
export const fleetCells = (fleet) => fleet.reduce((sum, ship) => sum + ship.size, 0);

/** Expand {name: quantity} selections into a flat list of ships using the catalog sizes. */
export function expandFleet(catalog, quantities) {
  return catalog.flatMap((ship) => Array.from({ length: quantities[ship.name] ?? 0 }, () => ({ name: ship.name, size: ship.size })));
}

export const spentBudget = (catalog, quantities) =>
  catalog.reduce((sum, ship) => sum + ship.cost * (quantities[ship.name] ?? 0), 0);

/** Hide enemy ships: the opponent's board is shown with hulls masked as water. */
export const maskShips = (grid) => grid.map((line) => line.map((cell) => (cell === "S" ? "~" : cell)));
