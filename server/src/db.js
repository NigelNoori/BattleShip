import { DatabaseSync } from "node:sqlite";

const SCHEMA = `
CREATE TABLE IF NOT EXISTS matches (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  player          TEXT    NOT NULL,
  strategy        TEXT    NOT NULL CHECK (strategy IN ('random', 'center', 'sweep')),
  won             INTEGER NOT NULL CHECK (won IN (0, 1)),
  shots           INTEGER NOT NULL CHECK (shots >= 0),
  rounds          INTEGER NOT NULL DEFAULT 0,
  hot_shot        INTEGER NOT NULL DEFAULT 0,
  perfect_victory INTEGER NOT NULL DEFAULT 0,
  fleet           TEXT    NOT NULL DEFAULT '[]',
  played_at       TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS idx_matches_player ON matches (player);
`;

/** Open (or create) the SQLite database and make sure the schema exists. */
export function openDb(file = ":memory:") {
  const db = new DatabaseSync(file);
  db.exec("PRAGMA journal_mode = WAL;");
  db.exec(SCHEMA);
  return db;
}

const toMatch = (row) => ({
  id: row.id,
  player: row.player,
  strategy: row.strategy,
  won: row.won === 1,
  shots: row.shots,
  rounds: row.rounds,
  hotShot: row.hot_shot === 1,
  perfectVictory: row.perfect_victory === 1,
  fleet: JSON.parse(row.fleet),
  playedAt: row.played_at,
});

export function insertMatch(db, m) {
  const result = db
    .prepare(
      `INSERT INTO matches (player, strategy, won, shots, rounds, hot_shot, perfect_victory, fleet)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      m.player,
      m.strategy,
      m.won ? 1 : 0,
      m.shots,
      m.rounds,
      m.hotShot ? 1 : 0,
      m.perfectVictory ? 1 : 0,
      JSON.stringify(m.fleet),
    );
  return getMatch(db, Number(result.lastInsertRowid));
}

export function getMatch(db, id) {
  const row = db.prepare("SELECT * FROM matches WHERE id = ?").get(id);
  return row ? toMatch(row) : null;
}

export function listMatches(db, { player, limit = 20 } = {}) {
  const rows = player
    ? db.prepare("SELECT * FROM matches WHERE player = ? ORDER BY id DESC LIMIT ?").all(player, limit)
    : db.prepare("SELECT * FROM matches ORDER BY id DESC LIMIT ?").all(limit);
  return rows.map(toMatch);
}

/** One row per player: record, win rate and the fewest shots needed for a win. */
export function leaderboard(db, limit = 10) {
  return db
    .prepare(
      `SELECT player,
              COUNT(*)                                   AS games,
              SUM(won)                                   AS wins,
              COUNT(*) - SUM(won)                        AS losses,
              ROUND(100.0 * SUM(won) / COUNT(*), 1)      AS win_rate,
              MIN(CASE WHEN won = 1 THEN shots END)      AS best_win_shots
       FROM matches
       GROUP BY player
       ORDER BY wins DESC, win_rate DESC, best_win_shots ASC, player ASC
       LIMIT ?`,
    )
    .all(limit)
    .map((r) => ({
      player: r.player,
      games: r.games,
      wins: r.wins,
      losses: r.losses,
      winRate: r.win_rate,
      bestWinShots: r.best_win_shots,
    }));
}
