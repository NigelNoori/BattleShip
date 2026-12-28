import { useEffect, useRef, useState } from "react";
import { api } from "../api.js";
import { maskShips, parseBoard } from "../lib.js";
import Board from "./Board.jsx";

const AI_DELAY_MS = 700;

export default function Battle({ strategy, onFinished }) {
  const [state, setState] = useState(null);
  const [log, setLog] = useState(["Battle stations! You fire first."]);
  const [turn, setTurn] = useState("player"); // "player" | "ai" | "over"
  const [shots, setShots] = useState(0);
  const [radarMode, setRadarMode] = useState(false);
  const [radarUsed, setRadarUsed] = useState(false);
  const [error, setError] = useState("");
  const shotsRef = useRef(0);

  const say = (line) => setLog((l) => [line, ...l].slice(0, 8));
  const refresh = async () => setState(await api.state());

  useEffect(() => {
    refresh().catch((e) => setError(e.message));
  }, []);

  async function finishIfWon() {
    const result = await api.winner();
    if (!result.hasWinner) return false;
    setTurn("over");
    onFinished({ winner: result.winner, shots: shotsRef.current });
    return true;
  }

  async function fire(row, col) {
    if (turn !== "player") return;
    setError("");
    try {
      setTurn("ai");
      const result = await api.fire(1, 2, row, col);
      shotsRef.current += 1;
      setShots(shotsRef.current);
      say(`You fired at ${"ABCDE"[col]}${row + 1}: ${result.message}.`);
      await refresh();
      if (await finishIfWon()) return;
      await new Promise((resolve) => setTimeout(resolve, AI_DELAY_MS));
      const target = await api.aiShot(strategy);
      const reply = await api.fire(2, 1, target.row, target.col);
      say(`Enemy fired at ${"ABCDE"[target.col]}${target.row + 1}: ${reply.message}.`);
      await refresh();
      if (await finishIfWon()) return;
      setTurn("player");
    } catch (e) {
      setError(e.message);
      setTurn("player");
    }
  }

  async function radar(row, col) {
    setRadarMode(false);
    try {
      const scan = await api.radar(row, col);
      setRadarUsed(true);
      say(`Radar sweep around ${"ABCDE"[col]}${row + 1}: ${scan.message}`);
    } catch (e) {
      setError(e.message);
    }
  }

  if (!state) return <p className="notice">{error || "Loading the battle…"}</p>;

  const mine = parseBoard(state.player1Board.rows);
  const theirs = maskShips(parseBoard(state.player2Board.rows));
  const enemyLeft = state.player2Ships.filter((s) => !s.destroyed);
  const myLeft = state.player1Ships.filter((s) => !s.destroyed);

  return (
    <div className="panel wide">
      <div className="status">
        <strong>{turn === "player" ? (radarMode ? "Pick the centre of the radar sweep" : "Your turn: pick a target") : turn === "ai" ? "Enemy is aiming…" : "Battle over"}</strong>
        <span>Shots fired: {shots}</span>
        <button type="button" onClick={() => setRadarMode(!radarMode)} disabled={turn !== "player" || radarUsed}>
          {radarUsed ? "Radar used" : radarMode ? "Cancel radar" : "Use radar (one charge)"}
        </button>
      </div>
      <div className="boards">
        <Board title="Enemy waters" grid={theirs} onCellClick={radarMode ? radar : fire} disabled={turn !== "player"} />
        <Board title="Your waters" grid={mine} />
      </div>
      <div className="fleets">
        <p>Enemy ships afloat: <strong>{enemyLeft.length}</strong> ({enemyLeft.map((s) => s.name).join(", ") || "none"})</p>
        <p>Your ships afloat: <strong>{myLeft.length}</strong> ({myLeft.map((s) => `${s.name} ${s.health}/${s.size}`).join(", ") || "none"})</p>
      </div>
      {error && <p className="notice warn">{error}</p>}
      <ol className="log" aria-live="polite">
        {log.map((line, i) => <li key={`${i}-${line}`}>{line}</li>)}
      </ol>
    </div>
  );
}
