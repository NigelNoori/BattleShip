import assert from "node:assert/strict";
import { createServer } from "node:http";
import { after, before, beforeEach, test } from "node:test";
import { createApp } from "../src/app.js";
import { openDb } from "../src/db.js";

// A tiny stand-in for the C++ game server so the API can be tested on its own.
const calls = [];
let boardRows = ["~ ~ ~ ~ ~", "~ ~ ~ ~ ~", "~ ~ X ~ ~", "~ ~ ~ ~ ~", "~ ~ ~ ~ ~"];
const fakeGame = createServer((req, res) => {
  let body = "";
  req.on("data", (chunk) => (body += chunk));
  req.on("end", () => {
    calls.push(`${req.method} ${req.url}${body ? ` ${body}` : ""}`);
    res.setHeader("Content-Type", "application/json");
    if (req.url === "/game/state") {
      res.end(JSON.stringify({ status: "ok", currentPlayer: 1, player1Board: { rows: boardRows }, player2Board: { rows: boardRows } }));
    } else if (req.url === "/game/winner") {
      res.end(JSON.stringify({ hasWinner: false, winner: 0, message: "No winner yet" }));
    } else if (req.url === "/teapot") {
      res.statusCode = 418;
      res.end(JSON.stringify({ status: "error" }));
    } else {
      res.end(JSON.stringify({ status: "ok", message: "fine" }));
    }
  });
});

let baseUrl;
let stop;
let db;
const gameUrl = () => `http://127.0.0.1:${fakeGame.address().port}`;

before(async () => {
  await new Promise((resolve) => fakeGame.listen(0, "127.0.0.1", resolve));
});

beforeEach(async () => {
  calls.length = 0;
  db = openDb();
  const server = createApp({ db, gameServerUrl: gameUrl() }).listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
  stop = () => new Promise((resolve) => server.close(resolve));
});

after(() => fakeGame.close());

const api = async (path, init = {}) => {
  const res = await fetch(baseUrl + path, {
    ...init,
    headers: init.body ? { "Content-Type": "application/json" } : undefined,
    body: init.body ? JSON.stringify(init.body) : undefined,
  });
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null };
};
const match = (over = {}) => ({ player: "Nigel", strategy: "center", won: true, shots: 12, rounds: 12, fleet: ["Patrol"], ...over });

test("health reports the game server status", async () => {
  const res = await api("/api/health");
  assert.deepEqual(res.body, { status: "ok", gameServer: "up" });
  await stop();
});

test("health still answers when the game server is down", async () => {
  await stop();
  const server = createApp({ db, gameServerUrl: "http://127.0.0.1:9" }).listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  const res = await fetch(`http://127.0.0.1:${server.address().port}/api/health`);
  assert.deepEqual(await res.json(), { status: "ok", gameServer: "down" });
  server.close();
});

test("a recorded match can be read back and mirrors to the game server profile", async () => {
  const created = await api("/api/matches", { method: "POST", body: match({ hotShot: true }) });
  assert.equal(created.status, 201);
  assert.equal(created.body.player, "Nigel");
  assert.equal(created.body.hotShot, true);
  assert.deepEqual(created.body.fleet, ["Patrol"]);

  const list = await api("/api/matches");
  assert.equal(list.body.length, 1);
  assert.equal((await api(`/api/matches/${created.body.id}`)).body.shots, 12);
  assert.ok(calls.includes("POST /profiles/Nigel/win"));
  await stop();
});

test("invalid matches are rejected with 400", async () => {
  for (const bad of [match({ player: "" }), match({ strategy: "psychic" }), match({ won: "yes" }), match({ shots: -1 }), match({ fleet: "Patrol" })]) {
    assert.equal((await api("/api/matches", { method: "POST", body: bad })).status, 400);
  }
  const garbage = await fetch(`${baseUrl}/api/matches`, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{nope" });
  assert.equal(garbage.status, 400);
  assert.equal((await api("/api/matches/999")).status, 404);
  await stop();
});

test("leaderboard ranks by wins and reports win rate and best win", async () => {
  const post = (body) => api("/api/matches", { method: "POST", body });
  await post(match({ player: "Ava", shots: 20 }));
  await post(match({ player: "Ava", shots: 9 }));
  await post(match({ player: "Ava", won: false, shots: 25 }));
  await post(match({ player: "Ben", shots: 15 }));
  await post(match({ player: "Cy", won: false, shots: 30 }));

  const { body } = await api("/api/leaderboard");
  assert.deepEqual(body.map((r) => r.player), ["Ava", "Ben", "Cy"]);
  assert.deepEqual(body[0], { player: "Ava", games: 3, wins: 2, losses: 1, winRate: 66.7, bestWinShots: 9 });
  assert.equal(body[2].bestWinShots, null);
  await stop();
});

test("matches can be filtered by player", async () => {
  await api("/api/matches", { method: "POST", body: match({ player: "Ava" }) });
  await api("/api/matches", { method: "POST", body: match({ player: "Ben" }) });
  const { body } = await api("/api/matches?player=Ben");
  assert.deepEqual(body.map((m) => m.player), ["Ben"]);
  await stop();
});

test("the AI endpoint shoots next to a hit on the live board", async () => {
  const { status, body } = await api("/api/ai/center/shot");
  assert.equal(status, 200);
  assert.equal(body.strategy, "center");
  assert.equal(Math.abs(body.row - 2) + Math.abs(body.col - 2), 1);
  assert.equal((await api("/api/ai/psychic/shot")).status, 404);
  await stop();
});

test("unknown /api routes are proxied to the game server, keeping status and body", async () => {
  const state = await api("/api/game/winner");
  assert.deepEqual(state.body, { hasWinner: false, winner: 0, message: "No winner yet" });
  const fire = await api("/api/game/fire", { method: "POST", body: { attacker: 1, defender: 2, row: 0, col: 1 } });
  assert.equal(fire.body.message, "fine");
  assert.ok(calls.some((c) => c.startsWith("POST /game/fire") && c.includes('"row":0')));
  assert.equal((await api("/api/teapot")).status, 418);
  await api("/api/game/reset", { method: "POST" });
  assert.ok(calls.includes("POST /game/reset"), "a POST without a body is forwarded without one");
  await stop();
});

test("proxy answers 502 when the game server is unreachable", async () => {
  await stop();
  const server = createApp({ db, gameServerUrl: "http://127.0.0.1:9" }).listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  const res = await fetch(`http://127.0.0.1:${server.address().port}/api/game/state`);
  assert.equal(res.status, 502);
  server.close();
});
