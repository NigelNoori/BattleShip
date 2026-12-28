import express from "express";
import { STRATEGIES, chooseShot, parseBoard } from "./ai.js";
import { getMatch, insertMatch, leaderboard, listMatches } from "./db.js";

const NAME_PATTERN = /^[\p{L}\p{N} _.'-]{1,24}$/u;

/** Validate a finished-match payload; returns { value } or { error }. */
export function validateMatch(body) {
  if (!body || typeof body !== "object") return { error: "Body must be a JSON object" };
  const player = typeof body.player === "string" ? body.player.trim() : "";
  if (!NAME_PATTERN.test(player)) return { error: "player must be 1-24 letters, digits, spaces or . _ ' -" };
  if (!STRATEGIES.includes(body.strategy)) return { error: `strategy must be one of ${STRATEGIES.join(", ")}` };
  if (typeof body.won !== "boolean") return { error: "won must be true or false" };
  for (const key of ["shots", "rounds"]) {
    if (!Number.isInteger(body[key]) || body[key] < 0 || body[key] > 10000) return { error: `${key} must be a non-negative integer` };
  }
  const fleet = body.fleet ?? [];
  if (!Array.isArray(fleet) || fleet.length > 20 || !fleet.every((s) => typeof s === "string" && s.length <= 24)) {
    return { error: "fleet must be a list of ship names" };
  }
  return {
    value: {
      player,
      strategy: body.strategy,
      won: body.won,
      shots: body.shots,
      rounds: body.rounds,
      hotShot: body.hotShot === true,
      perfectVictory: body.perfectVictory === true,
      fleet,
    },
  };
}

/**
 * Build the Express app.
 *  - `db`: an open node:sqlite database (see db.js)
 *  - `gameServerUrl`: base URL of the C++ Oat++ game server
 */
export function createApp({ db, gameServerUrl = "http://localhost:8800", fetchImpl = fetch }) {
  const app = express();
  app.disable("x-powered-by");
  app.use(express.json({ limit: "32kb" }));

  const gameServer = (path, init) => fetchImpl(new URL(path, gameServerUrl), init);

  app.get("/api/health", async (_req, res) => {
    let gameServerUp = false;
    try {
      gameServerUp = (await gameServer("/game/state", { signal: AbortSignal.timeout(1500) })).ok;
    } catch {
      gameServerUp = false;
    }
    res.json({ status: "ok", gameServer: gameServerUp ? "up" : "down" });
  });

  // ---- Match history (SQLite) -------------------------------------------------

  app.post("/api/matches", async (req, res) => {
    const { value, error } = validateMatch(req.body);
    if (error) return res.status(400).json({ error });
    const match = insertMatch(db, value);

    // Mirror the result into the C++ server's own profile store. Best effort only:
    // the SQLite record above is the source of truth for history and the leaderboard.
    try {
      const json = { "Content-Type": "application/json" };
      const name = encodeURIComponent(value.player);
      await gameServer("/profiles", { method: "POST", headers: json, body: JSON.stringify({ name: value.player }) });
      await gameServer(`/profiles/${name}/${value.won ? "win" : "loss"}`, { method: "POST" });
    } catch {
      /* game server offline: ignore */
    }
    res.status(201).json(match);
  });

  app.get("/api/matches", (req, res) => {
    const limit = Math.min(Math.max(Number.parseInt(req.query.limit, 10) || 20, 1), 100);
    const player = typeof req.query.player === "string" && req.query.player ? req.query.player : undefined;
    res.json(listMatches(db, { player, limit }));
  });

  app.get("/api/matches/:id", (req, res) => {
    const match = getMatch(db, Number.parseInt(req.params.id, 10));
    if (!match) return res.status(404).json({ error: "Match not found" });
    res.json(match);
  });

  app.get("/api/leaderboard", (req, res) => {
    const limit = Math.min(Math.max(Number.parseInt(req.query.limit, 10) || 10, 1), 50);
    res.json(leaderboard(db, limit));
  });

  // ---- AI opponents -----------------------------------------------------------

  // Picks the AI's next shot at `defender` (default: player 1) using the live board from the game server.
  app.get("/api/ai/:strategy/shot", async (req, res) => {
    const { strategy } = req.params;
    if (!STRATEGIES.includes(strategy)) return res.status(404).json({ error: `Unknown strategy: ${strategy}` });
    const defender = req.query.defender === "2" ? 2 : 1;
    try {
      const state = await (await gameServer("/game/state")).json();
      const grid = parseBoard(state[`player${defender}Board`].rows);
      const shot = chooseShot(strategy, grid);
      if (!shot) return res.status(409).json({ error: "No cells left to shoot at" });
      res.json({ strategy, ...shot });
    } catch {
      res.status(502).json({ error: "Game server is not reachable" });
    }
  });

  // ---- Everything else under /api goes to the C++ game server -----------------

  app.use("/api", async (req, res) => {
    const target = req.originalUrl.replace(/^\/api/, "") || "/";
    // Only forward a body the client actually sent: Oat++ endpoints that ignore the body
    // leave its bytes on the keep-alive connection, which corrupts the next request.
    const hasBody = Number(req.headers["content-length"] ?? 0) > 0;
    try {
      const upstream = await gameServer(target, {
        method: req.method,
        headers: hasBody ? { "Content-Type": "application/json" } : undefined,
        body: hasBody ? JSON.stringify(req.body) : undefined,
      });
      res.status(upstream.status);
      res.type(upstream.headers.get("content-type") ?? "application/json");
      res.send(await upstream.text());
    } catch {
      res.status(502).json({ error: "Game server is not reachable" });
    }
  });

  app.use((err, _req, res, _next) => {
    if (err.type === "entity.parse.failed") return res.status(400).json({ error: "Invalid JSON" });
    res.status(500).json({ error: "Internal server error" });
  });

  return app;
}
