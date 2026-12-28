// Thin client for the Node.js API (which proxies the C++ game server under /api).

async function request(path, { method = "GET", body } = {}) {
  const res = await fetch(`/api${path}`, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    throw new Error(`Unexpected response from the server (${res.status})`);
  }
  if (!res.ok || data?.status === "error") throw new Error(data?.message ?? data?.error ?? `Request failed (${res.status})`);
  return data;
}

export const api = {
  health: () => request("/health"),
  catalog: () => request("/shop/catalog"),
  buyFleet: (ships) => request("/shop/buy", { method: "POST", body: { rows: 5, cols: 5, ships } }),
  reset: () => request("/game/reset", { method: "POST" }),
  state: () => request("/game/state"),
  place: (player, ship) =>
    request("/game/place", { method: "POST", body: { player, shipName: ship.name, row: ship.row, col: ship.col, orientation: ship.orientation } }),
  fire: (attacker, defender, row, col) => request("/game/fire", { method: "POST", body: { attacker, defender, row, col } }),
  aiShot: (strategy) => request(`/ai/${strategy}/shot?defender=1`),
  radar: (centerRow, centerCol) => request("/game/radar", { method: "POST", body: { player: 1, centerRow, centerCol } }),
  winner: () => request("/game/winner"),
  achievements: (winner) => request(`/game/achievements/${winner}`),
  recordMatch: (match) => request("/matches", { method: "POST", body: match }),
  matches: (limit = 10) => request(`/matches?limit=${limit}`),
  leaderboard: () => request("/leaderboard"),
};
