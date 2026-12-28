import { useMemo, useState } from "react";
import { api } from "../api.js";
import { autoPlace, canPlace, parseBoard, shipCells, withShip } from "../lib.js";
import Board from "./Board.jsx";

const emptyGrid = () => parseBoard(Array(5).fill("~ ~ ~ ~ ~"));

export default function Placement({ fleet, onReady }) {
  const [grid, setGrid] = useState(emptyGrid);
  const [placed, setPlaced] = useState([]);
  const [orientation, setOrientation] = useState("H");
  const [hover, setHover] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const next = fleet[placed.length];
  const preview = useMemo(() => {
    if (!next || !hover) return null;
    const cells = shipCells(hover.row, hover.col, next.size, orientation);
    return {
      keys: new Set(cells.map((c) => `${c.row},${c.col}`)),
      valid: canPlace(grid, hover.row, hover.col, next.size, orientation),
    };
  }, [next, hover, orientation, grid]);

  async function place(row, col) {
    if (!next || !canPlace(grid, row, col, next.size, orientation)) return;
    setError("");
    try {
      const ship = { name: next.name, size: next.size, row, col, orientation };
      await api.place(1, ship);
      setGrid(withShip(grid, row, col, next.size, orientation));
      setPlaced([...placed, ship]);
    } catch (e) {
      setError(e.message);
    }
  }

  async function randomise() {
    setBusy(true);
    setError("");
    try {
      await api.reset();
      const layout = autoPlace(fleet);
      let g = emptyGrid();
      for (const ship of layout) {
        await api.place(1, ship);
        g = withShip(g, ship.row, ship.col, ship.size, ship.orientation);
      }
      setGrid(g);
      setPlaced(layout);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function reset() {
    await api.reset();
    setGrid(emptyGrid());
    setPlaced([]);
  }

  async function launch() {
    setBusy(true);
    setError("");
    try {
      // The enemy fleet is hidden from the player and placed at random.
      for (const ship of autoPlace(fleet)) await api.place(2, ship);
      onReady();
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  }

  const done = placed.length === fleet.length;
  return (
    <div className="panel">
      <h2>Position your fleet</h2>
      <p>
        {done ? "All ships in position." : <>Place the <strong>{next.name}</strong> ({next.size} cells).</>}
      </p>
      <div className="toolbar">
        <button type="button" onClick={() => setOrientation(orientation === "H" ? "V" : "H")} disabled={done}>
          Direction: {orientation === "H" ? "horizontal" : "vertical"}
        </button>
        <button type="button" onClick={randomise} disabled={busy}>Auto-place</button>
        <button type="button" onClick={reset} disabled={busy || placed.length === 0}>Clear</button>
      </div>
      <Board
        title="Your waters"
        grid={grid}
        onCellClick={done ? undefined : place}
        onCellHover={(row, col) => setHover({ row, col })}
        onLeave={() => setHover(null)}
        preview={preview?.keys}
        previewValid={preview?.valid}
      />
      {error && <p className="notice warn">{error}</p>}
      <button type="button" className="primary" disabled={!done || busy} onClick={launch}>
        Start battle
      </button>
    </div>
  );
}
