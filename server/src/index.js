import { createApp } from "./app.js";
import { openDb } from "./db.js";

const port = Number(process.env.PORT ?? 3000);
const dbFile = process.env.DB_FILE ?? "battleship.db";
const gameServerUrl = process.env.GAME_SERVER_URL ?? "http://localhost:8800";

const app = createApp({ db: openDb(dbFile), gameServerUrl });
app.listen(port, () => {
  console.log(`BattleShip API on http://localhost:${port}  (db: ${dbFile}, game server: ${gameServerUrl})`);
});
