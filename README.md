# Battleship: REST microservices in C++

A Battleship game that runs in the browser ("Naval Command" UI) and is backed by a REST game server plus three AI opponent services. The servers are written in C++ with [Oat++](https://oatpp.io/), and a small Python proxy serves the web page.

## Architecture

| Part | Folder / file | What it does |
|---|---|---|
| Game server | `gameServer/` | Ship placement, firing, hit / destroy / winner detection, game stats and reset. Also acts as a gateway to the AI services. |
| Random AI | `randomAiServer/` | Suggests the next shot at random. |
| Center AI | `centerAiServer/` | Suggests shots starting from the center of the board. |
| Sweep AI | `sweepAiServer/` | Suggests shots by sweeping across the board. |
| Web UI | `index.html` | Single-page Battleship interface that talks to the game server. |
| Proxy | `proxy.py` | Serves `index.html` and forwards `/api/*` to the game server with CORS headers. |

## Build

You need `g++` and Oat++ 1.3.0 with oatpp-swagger installed under `/usr/local` (the include and library paths are set at the top of each service's Makefile). Then run `make servers` in the repo root to build all four servers. `make clean` removes the binaries.

## Run

Start the game server and the three AI servers from their folders. To play in the browser, run `python3 proxy.py` and open `http://localhost:8080`. The game server address the proxy forwards to is the `GAME_SERVER` constant at the top of `proxy.py`; set it to the port your game server listens on. `demo.sh` shows the same API with curl and expects the game server on `localhost:8000`.

## REST API (game server)

Core: `GET /game/state`, `POST /game/place`, `POST /game/fire`, `GET /game/winner`.

Extras: `GET /game/ships/{player}/health`, `GET /game/ships/{player}/destroyed`, `GET /game/current-player`, `GET /game/stats`, `POST /game/reset`, `DELETE /game/ship/{player}/{row}/{col}`.

AI gateway: `GET /ai/random/shot`, `GET /ai/center/shot`, `GET /ai/sweep/shot`.

Requests and responses are JSON. Invalid players, coordinates, request bodies and repeated shots return a 400 with a message.

## Notes

This project started from the ShapeREST microservice example used in a university course, which is why some folders and build files still follow that layout. `EVOLUTION.md` lists how the text-based Battleship game was refactored into these services, and what was fixed along the way.
