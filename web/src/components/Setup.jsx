import { useEffect, useState } from "react";
import { api } from "../api.js";
import { FLEET_BUDGET_CELLS, STRATEGIES, expandFleet, fleetCells, spentBudget } from "../lib.js";

const DESCRIPTION = {
  random: "Fires at random cells. Easy.",
  center: "Works outward from the middle of the board.",
  sweep: "Sweeps the board on a checkerboard pattern.",
};

export default function Setup({ player, onPlayerChange, strategy, onStrategyChange, onReady }) {
  const [shop, setShop] = useState(null);
  const [quantities, setQuantities] = useState({ Patrol: 1, Submarine: 1, Destroyer: 1 });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.catalog().then(setShop).catch((e) => setError(`Can't reach the game server: ${e.message}`));
  }, []);

  if (!shop) return <p className="notice">{error || "Loading the shop…"}</p>;

  const spent = spentBudget(shop.catalog, quantities);
  const fleet = expandFleet(shop.catalog, quantities);
  const cells = fleetCells(fleet);
  const problem =
    fleet.length === 0 ? "Buy at least one ship."
    : spent > shop.budget ? "Over budget."
    : cells > FLEET_BUDGET_CELLS ? `Too big for a 5×5 board (max ${FLEET_BUDGET_CELLS} hull cells).`
    : !player.trim() ? "Enter your name."
    : "";

  const change = (name, delta) =>
    setQuantities((q) => ({ ...q, [name]: Math.max(0, Math.min(5, (q[name] ?? 0) + delta)) }));

  async function start() {
    setBusy(true);
    setError("");
    try {
      const ships = Object.entries(quantities).filter(([, n]) => n > 0).map(([name, quantity]) => ({ name, quantity }));
      await api.buyFleet(ships); // the C++ shop validates the budget
      await api.reset();
      onReady(fleet);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="panel">
      <h2>Mission briefing</h2>
      <label className="field">
        Captain
        <input value={player} maxLength={24} onChange={(e) => onPlayerChange(e.target.value)} placeholder="Your name" />
      </label>

      <fieldset>
        <legend>Opponent</legend>
        <div className="choices">
          {STRATEGIES.map((s) => (
            <label key={s} className={`choice${strategy === s ? " selected" : ""}`}>
              <input type="radio" name="strategy" checked={strategy === s} onChange={() => onStrategyChange(s)} />
              <strong>{s}</strong>
              <span>{DESCRIPTION[s]}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend>
          Fleet · budget {spent}/{shop.budget}
        </legend>
        <table className="shop">
          <tbody>
            {shop.catalog.map((ship) => (
              <tr key={ship.name}>
                <th scope="row">{ship.name}</th>
                <td>{ship.size} cells</td>
                <td>cost {ship.cost}</td>
                <td className="qty">
                  <button type="button" onClick={() => change(ship.name, -1)} aria-label={`Fewer ${ship.name}`}>−</button>
                  <output>{quantities[ship.name] ?? 0}</output>
                  <button type="button" onClick={() => change(ship.name, 1)} aria-label={`More ${ship.name}`}>+</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </fieldset>

      {(problem || error) && <p className="notice warn">{error || problem}</p>}
      <button type="button" className="primary" disabled={Boolean(problem) || busy} onClick={start}>
        {busy ? "Preparing…" : "Deploy fleet"}
      </button>
    </div>
  );
}
