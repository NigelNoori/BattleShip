import { useState } from "react";
import { api } from "./api.js";
import Battle from "./components/Battle.jsx";
import Placement from "./components/Placement.jsx";
import Setup from "./components/Setup.jsx";
import Stats from "./components/Stats.jsx";

const saved = (key, fallback) => {
  try {
    return localStorage.getItem(key) ?? fallback;
  } catch {
    return fallback;
  }
};

export default function App() {
  const [tab, setTab] = useState("play");
  const [phase, setPhase] = useState("setup"); // setup | place | battle | over
  const [player, setPlayer] = useState(() => saved("battleship.player", ""));
  const [strategy, setStrategy] = useState(() => saved("battleship.strategy", "center"));
  const [fleet, setFleet] = useState([]);
  const [result, setResult] = useState(null);

  const rememberPlayer = (name) => {
    setPlayer(name);
    try { localStorage.setItem("battleship.player", name); } catch { /* storage unavailable */ }
  };
  const rememberStrategy = (name) => {
    setStrategy(name);
    try { localStorage.setItem("battleship.strategy", name); } catch { /* storage unavailable */ }
  };

  async function onFinished({ winner, shots }) {
    const won = winner === 1;
    let badges = { rounds: shots, hotShot: false, perfectVictory: false };
    try {
      const a = await api.achievements(winner);
      badges = { rounds: a.rounds, hotShot: won && a.hotShot, perfectVictory: won && a.perfectVictory };
    } catch { /* achievements are optional */ }
    const match = { player: player.trim(), strategy, won, shots, fleet: fleet.map((s) => s.name), ...badges };
    let saved = true;
    try {
      await api.recordMatch(match);
    } catch {
      saved = false;
    }
    setResult({ ...match, saved });
    setPhase("over");
  }

  return (
    <main>
      <header>
        <h1>Naval Command</h1>
        <nav>
          <button type="button" className={tab === "play" ? "active" : ""} onClick={() => setTab("play")}>Play</button>
          <button type="button" className={tab === "stats" ? "active" : ""} onClick={() => setTab("stats")}>Leaderboard</button>
        </nav>
      </header>

      {tab === "stats" && <Stats player={player} />}

      {tab === "play" && phase === "setup" && (
        <Setup
          player={player}
          onPlayerChange={rememberPlayer}
          strategy={strategy}
          onStrategyChange={rememberStrategy}
          onReady={(ships) => { setFleet(ships); setPhase("place"); }}
        />
      )}
      {tab === "play" && phase === "place" && <Placement fleet={fleet} onReady={() => setPhase("battle")} />}
      {tab === "play" && phase === "battle" && <Battle strategy={strategy} onFinished={onFinished} />}
      {tab === "play" && phase === "over" && result && (
        <div className="panel">
          <h2 className={result.won ? "won" : "lost"}>{result.won ? "Victory!" : "Defeat"}</h2>
          <p>
            {result.won ? "You sank the enemy fleet" : "The enemy sank your fleet"} against the {result.strategy} AI after {result.shots} of your shots.
          </p>
          <p>
            {result.hotShot && <span className="badge">Hot shot · won in under 20 shots</span>}
            {result.perfectVictory && <span className="badge">Perfect victory</span>}
          </p>
          {!result.saved && <p className="notice warn">The result could not be saved to the leaderboard.</p>}
          <div className="toolbar">
            <button type="button" className="primary" onClick={() => setPhase("setup")}>Play again</button>
            <button type="button" onClick={() => setTab("stats")}>Leaderboard</button>
          </div>
        </div>
      )}
    </main>
  );
}
