# BattleShip

A full-stack Battleship game. A **React** front end talks to a **Node.js** API (with a **SQLite** match history and leaderboard), which sits in front of a **C++ (Oat++) REST game server** that owns the rules of the game.

```
React + Vite (web/, :5173)  →  Node.js + Express + SQLite (server/, :3000)  →  C++ Oat++ game server (gameServer/, :8800)
```

## What you can do

- Pick your name, an AI opponent (`random`, `center` or `sweep`) and buy a fleet with the in-game shop (20 point budget).
- Place your ships by hand (click to place, toggle horizontal / vertical) or auto-place them.
- Fight a turn-based battle on a 5×5 board, with a one-shot radar sweep.
- Earn *Hot shot* (won in under 20 shots) and *Perfect victory* badges.
- Every finished battle is saved to SQLite and shows up on the leaderboard.

## Parts

| Part | Folder | What it does |
|---|---|---|
| Web app | `web/` | React 18 + Vite single-page app: setup / shop, ship placement, battle, leaderboard. |
| API | `server/` | Node.js + Express. Stores matches in SQLite (`node:sqlite`), serves `/api/matches` and `/api/leaderboard`, implements the AI shot strategies, and proxies every other `/api/*` call to the C++ game server. Tested with `node:test`. |
| Game server | `gameServer/` | C++ / Oat++ REST service: ship placement, firing, hit / destroy / winner detection, radar, achievements, profiles and the fleet shop. |
| AI services | `randomAiServer/`, `centerAiServer/`, `sweepAiServer/` | Small Oat++ services on ports 8801–8803. They currently return fixed placeholder shots, so the real strategies live in `server/src/ai.js`. |
| Original UI | `index.html`, `proxy.py` | The first, plain-HTML version of the interface and the Python proxy that serves it on port 8080. |

## Run it

You need `g++`, Oat++ 1.3.0 plus oatpp-swagger (installed under `/usr/local`, see the CI workflow for the exact steps), and Node.js 22.13 or newer.

```bash
# 1. C++ servers
make servers
(cd randomAiServer && ./randomAiServer &)
(cd centerAiServer && ./centerAiServer &)
(cd sweepAiServer  && ./sweepAiServer  &)
(cd gameServer     && ./gameServer     &)   # port 8800

# 2. Node.js API (port 3000)
cd server && npm install && npm start

# 3. React app (port 5173, proxies /api to the API)
cd web && npm install && npm run dev
```

Open <http://localhost:5173>. Configuration for the API: `PORT` (default 3000), `DB_FILE` (default `battleship.db`) and `GAME_SERVER_URL` (default `http://localhost:8800`).

## Tests and CI

```bash
cd server && npm test   # AI strategies, validation, SQLite leaderboard, proxy (against a stub game server)
cd web && npm test      # board and fleet helpers
```

GitHub Actions (`.github/workflows/ci.yml`) runs the API tests, the web tests and build, and builds all four C++ servers from source and smoke-tests them. A separate workflow runs Pylint on `proxy.py`.

## API

Owned by the Node.js server:

| Endpoint | Description |
|---|---|
| `GET /api/health` | API status and whether the game server is reachable. |
| `POST /api/matches` | Record a finished match (`player`, `strategy`, `won`, `shots`, `rounds`, `hotShot`, `perfectVictory`, `fleet`). |
| `GET /api/matches?player=&limit=` | Match history, newest first. |
| `GET /api/leaderboard` | Wins, losses, win rate and fewest shots in a win, per player. |
| `GET /api/ai/{random,center,sweep}/shot` | The AI's next shot against the live board. |

Forwarded to the game server (the `/api` prefix is stripped): `GET /game/state`, `POST /game/place`, `POST /game/fire`, `GET /game/winner`, `POST /game/radar`, `POST /game/reset`, `GET /game/stats`, `GET /game/achievements/{winner}`, `GET /game/ships/{player}/health`, `GET /game/ships/{player}/destroyed`, `DELETE /game/ship/{player}/{row}/{col}`, `GET|POST /profiles`, `POST /profiles/{name}/win|loss`, `GET /shop/catalog` and `POST /shop/buy`.

## Team and my role

The C++ game (REST game server, AI services and browser UI) was built by a four-person university team; I was the team lead and front-end developer. The React app, the Node.js API, the SQLite layer and the CI workflow were added afterwards as my own extension.

## Notes

The C++ part started from the ShapeREST microservice example used in a university course, and `EVOLUTION.md` describes how the text-based Battleship game was refactored into services. The React app, the Node.js API and the SQLite layer were added later; the board is a fixed 5×5 because that is what the game server supports.
