const LABEL = { "~": "water", S: "ship", X: "hit", O: "miss" };

/**
 * One 5x5 board. `onCellClick`, `onCellHover` and `preview` (a Set of "row,col" keys) are optional.
 */
export default function Board({ title, grid, onCellClick, onCellHover, onLeave, preview, previewValid = true, disabled }) {
  return (
    <section className="board-wrap" aria-label={title}>
      <h3>{title}</h3>
      <div className="board" onMouseLeave={onLeave}>
        {grid.map((line, row) =>
          line.map((cell, col) => {
            const key = `${row},${col}`;
            const inPreview = preview?.has(key);
            const clickable = onCellClick && !disabled && cell !== "X" && cell !== "O";
            return (
              <button
                key={key}
                type="button"
                className={`cell cell-${LABEL[cell]}${inPreview ? (previewValid ? " preview-ok" : " preview-bad") : ""}`}
                aria-label={`${title} row ${row + 1} column ${col + 1}: ${LABEL[cell]}`}
                disabled={!clickable}
                onClick={() => onCellClick?.(row, col)}
                onMouseEnter={() => onCellHover?.(row, col)}
                onFocus={() => onCellHover?.(row, col)}
              >
                {cell === "X" ? "✕" : cell === "O" ? "•" : ""}
              </button>
            );
          }),
        )}
      </div>
    </section>
  );
}
