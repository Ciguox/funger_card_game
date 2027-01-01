import { useEffect, useState } from "react";
import { CARD_DEFINITIONS } from "../../game/content/cards";
import { addInventoryCard, enterDebugRoom, getDebugRooms, jumpToBoss, jumpToFloor, setResource, shiftBossRounds, toggleCondition } from "../../game/debug/debug";
import type { ConditionId, ResourceKind, RunState } from "../../game/model/types";
import { getBossDistance, getBossRoundLimit, toMeters } from "../../game/run/run";
import { t } from "../../i18n";

const RESOURCES: ResourceKind[] = ["health", "hunger", "sanity"];
const CONDITIONS: ConditionId[] = ["confused", "broken_bones", "poisoned", "gangrene", "blind", "burned", "paralyzed"];
const CARD_IDS = Object.keys(CARD_DEFINITIONS);

interface DebugPanelProps {
  run: RunState;
  onChange: (run: RunState) => void;
  /** Como `onChange`, pero además abre la sala en la que acaba de entrar. */
  onEnterRoom: (run: RunState) => void;
}

/** Panel del modo desarrollador fuera de combate; se abre con su botón o con la tecla º (`). */
export function DebugPanel({ run, onChange, onEnterRoom }: DebugPanelProps) {
  const [open, setOpen] = useState(false);
  const [cardId, setCardId] = useState(CARD_IDS[0]);
  const [roomKey, setRoomKey] = useState("");
  const roomOptions = getDebugRooms(run).flatMap(({ type, events }) => events.map(({ event }) => ({ key: `${type}:${event}`, type, event })));
  // Al cambiar de región, la sala elegida puede dejar de existir.
  const selectedRoom = roomOptions.find((option) => option.key === roomKey) ?? roomOptions[0];

  useEffect(() => {
    function toggleOnKey(event: KeyboardEvent) {
      if (event.code === "Backquote" && !(event.target instanceof HTMLInputElement)) setOpen((current) => !current);
    }
    window.addEventListener("keydown", toggleOnKey);
    return () => window.removeEventListener("keydown", toggleOnKey);
  }, []);

  return (
    <aside className={`debug-panel ${open ? "open" : ""}`}>
      <button className="debug-toggle" aria-expanded={open} onClick={() => setOpen((current) => !current)}>🛠 {t.debug.open}</button>
      {open && (
        <div className="debug-body" aria-label={t.debug.title}>
          <p className="debug-seed">
            {t.debug.seed(run.dungeon.seed)}
            <button onClick={() => void navigator.clipboard?.writeText(String(run.dungeon.seed))}>{t.debug.copySeed}</button>
          </p>

          <h3>{t.debug.party}</h3>
          {run.party.map((member) => (
            <div className="debug-member" key={member.id}>
              <strong>{member.name}</strong>
              <div className="debug-resources">
                {RESOURCES.map((resource) => (
                  <label key={resource}>
                    {t.resourceLabels[resource]}
                    <input
                      type="number"
                      min={0}
                      max={member[resource].max}
                      value={member[resource].current}
                      onChange={(event) => onChange(setResource(run, member.id, resource, Number(event.target.value)))}
                    />
                  </label>
                ))}
              </div>
              <div className="debug-chips">
                {CONDITIONS.map((condition) => (
                  <button
                    key={condition}
                    aria-pressed={member.conditions.includes(condition)}
                    onClick={() => onChange(toggleCondition(run, member.id, condition))}
                  >
                    {t.statusEffects[condition].name}
                  </button>
                ))}
              </div>
            </div>
          ))}

          <h3>{t.debug.inventory}</h3>
          <div className="debug-row">
            <select aria-label={t.debug.inventory} value={cardId} onChange={(event) => setCardId(event.target.value)}>
              {CARD_IDS.map((id) => <option key={id} value={id}>{CARD_DEFINITIONS[id].name}</option>)}
            </select>
            <button onClick={() => onChange(addInventoryCard(run, cardId))}>{t.debug.addCard}</button>
          </div>

          <h3>{t.debug.boss(getBossDistance(run.bossPursuitRounds, getBossRoundLimit(run.difficulty)))}</h3>
          <div className="debug-row">
            {/* En metros de distancia: al restar, el jefe avanza. */}
            {[10, 1, -1, -10].map((delta) => (
              <button key={delta} onClick={() => onChange(shiftBossRounds(run, delta))}>{delta > 0 ? `−${toMeters(delta)}` : `+${toMeters(-delta)}`}</button>
            ))}
          </div>

          {selectedRoom && <>
            <h3>{t.debug.room}</h3>
            <div className="debug-row">
              <select aria-label={t.debug.room} value={selectedRoom.key} onChange={(event) => setRoomKey(event.target.value)}>
                {roomOptions.map(({ key, type, event }) => <option key={key} value={key}>{t.debug.roomOption(t.rooms[type], t.events[event].name)}</option>)}
              </select>
              <button onClick={() => { setOpen(false); onEnterRoom(enterDebugRoom(run, selectedRoom.type, selectedRoom.event)); }}>{t.debug.enterRoom}</button>
            </div>
          </>}

          <h3>{t.debug.jump}</h3>
          <div className="debug-chips">
            {run.dungeon.floors.map((floor) => (
              <button key={floor.index} onClick={() => onChange(jumpToFloor(run, floor.index))}>{t.debug.floor(floor.index + 1, t.regions[floor.region])}</button>
            ))}
            <button onClick={() => onChange(jumpToBoss(run))}>{t.debug.bossRoom}</button>
          </div>
        </div>
      )}
    </aside>
  );
}
