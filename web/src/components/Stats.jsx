import { useEffect, useState } from "react";
import { api } from "../api.js";

const when = (iso) => new Date(iso).toLocaleString([], { dateStyle: "medium", timeStyle: "short" });

export default function Stats({ player }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([api.leaderboard(), api.matches(10)])
      .then(([leaderboard, matches]) => setData({ leaderboard, matches }))
      .catch((e) => setError(e.message));
  }, []);

  if (error) return <p className="notice warn">{error}</p>;
  if (!data) return <p className="notice">Loading records…</p>;

  return (
    <div className="panel wide">
      <h2>Leaderboard</h2>
      {data.leaderboard.length === 0 ? (
        <p>No battles recorded yet. Win one!</p>
      ) : (
        <table className="records">
          <thead><tr><th>#</th><th>Captain</th><th>Wins</th><th>Losses</th><th>Win rate</th><th>Best win (shots)</th></tr></thead>
          <tbody>
            {data.leaderboard.map((r, i) => (
              <tr key={r.player} className={r.player === player ? "me" : ""}>
                <td>{i + 1}</td><td>{r.player}</td><td>{r.wins}</td><td>{r.losses}</td><td>{r.winRate}%</td><td>{r.bestWinShots ?? "–"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <h2>Recent battles</h2>
      {data.matches.length === 0 ? (
        <p>Nothing yet.</p>
      ) : (
        <table className="records">
          <thead><tr><th>When</th><th>Captain</th><th>Opponent</th><th>Result</th><th>Shots</th><th>Badges</th></tr></thead>
          <tbody>
            {data.matches.map((m) => (
              <tr key={m.id}>
                <td>{when(m.playedAt)}</td><td>{m.player}</td><td>{m.strategy} AI</td>
                <td className={m.won ? "won" : "lost"}>{m.won ? "Victory" : "Defeat"}</td>
                <td>{m.shots}</td>
                <td>{[m.hotShot && "Hot shot", m.perfectVictory && "Perfect victory"].filter(Boolean).join(", ") || "–"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
