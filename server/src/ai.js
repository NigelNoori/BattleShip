// AI opponents. The C++ AI microservices only return fixed placeholder shots,
// so the actual strategies live here, as pure functions that are easy to test.

export const STRATEGIES = ["random", "center", "sweep"];

const WATER = "~";
const HIT = "X";
const MISS = "O";

/** Parse the game server's board rows ("~ S X O ~") into a 2D array of cells. */
export function parseBoard(rows) {
  return rows.map((line) => line.trim().split(/\s+/));
}

const wasShot = (cell) => cell === HIT || cell === MISS;

function unshotCells(grid) {
  const cells = [];
  grid.forEach((line, row) =>
    line.forEach((cell, col) => {
      if (!wasShot(cell)) cells.push({ row, col });
    }),
  );
  return cells;
}

/** Unshot cells that touch a hit: finishing a damaged ship beats searching. */
function huntTargets(grid) {
  const found = new Map();
  grid.forEach((line, row) =>
    line.forEach((cell, col) => {
      if (cell !== HIT) return;
      for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
        const r = row + dr;
        const c = col + dc;
        if (grid[r] && grid[r][c] !== undefined && !wasShot(grid[r][c])) found.set(`${r},${c}`, { row: r, col: c });
      }
    }),
  );
  return [...found.values()];
}

const pick = (list, rng) => list[Math.floor(rng() * list.length)];

const strategies = {
  /** Pure guessing: any cell that has not been shot yet. */
  random: (grid, candidates, rng) => pick(candidates, rng),

  /** Works outward from the middle of the board, where ships are most likely to overlap. */
  center: (grid, candidates, rng) => {
    const midRow = (grid.length - 1) / 2;
    const midCol = (grid[0].length - 1) / 2;
    const dist = (c) => Math.abs(c.row - midRow) + Math.abs(c.col - midCol);
    const best = Math.min(...candidates.map(dist));
    return pick(candidates.filter((c) => dist(c) === best), rng);
  },

  /** Sweeps the board row by row on a checkerboard pattern, which still hits every ship of length 2+. */
  sweep: (grid, candidates) => {
    const parity = candidates.filter((c) => (c.row + c.col) % 2 === 0);
    return (parity.length ? parity : candidates)[0];
  },
};

/**
 * Choose the next shot against `grid` (the defender's board as returned by the game server).
 * `rng` is injectable so tests stay deterministic.
 */
export function chooseShot(strategy, grid, rng = Math.random) {
  if (!Object.hasOwn(strategies, strategy)) throw new RangeError(`Unknown strategy: ${strategy}`);
  const candidates = unshotCells(grid);
  if (candidates.length === 0) return null;
  const hunting = strategy === "random" ? [] : huntTargets(grid);
  return strategies[strategy](grid, hunting.length ? hunting : candidates, rng);
}

export { WATER, HIT, MISS };
