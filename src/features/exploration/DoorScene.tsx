import { useEffect, useRef, useState } from "react";
import { getDoorArt } from "../../components/art";
import { motionMs } from "../../components/motion";
import type { RoomType } from "../../game/model/types";

/** Lo que tarda la vista en acercarse a la puerta elegida (.first-person-view.entering). */
const ENTER_MS = 420;

/** Sitio de cada salida según cuántas haya: las paredes primero y el fondo del pasillo para la del centro. */
const DOOR_PLACES = [
  [],
  ["center"],
  ["left", "right"],
  ["left", "center", "right"],
  ["left", "far-left", "far-right", "right"],
] as const;

export interface SceneExit {
  id: string;
  /** null: una salida sin sección, como la sala del jefe. */
  roomType: RoomType | null;
  name: string;
  /** Lo que hay dentro, si está a la vista. */
  content: string | null;
  onEnter: () => void;
}

/** La sala en primera persona: cada salida es una puerta del pasillo. */
export function DoorScene({ exits }: { exits: SceneExit[] }) {
  const [enteringId, setEnteringId] = useState<string | null>(null);
  // Al terminar el acercamiento se usan las salidas actuales, por si la partida cambió mientras tanto.
  const exitsRef = useRef(exits);
  exitsRef.current = exits;

  useEffect(() => {
    if (!enteringId) return;
    const timer = window.setTimeout(() => {
      setEnteringId(null);
      exitsRef.current.find((exit) => exit.id === enteringId)?.onEnter();
    }, motionMs(ENTER_MS));
    return () => window.clearTimeout(timer);
  }, [enteringId]);

  const places = DOOR_PLACES[Math.min(exits.length, DOOR_PLACES.length - 1)];
  const enteringPlace = places[exits.findIndex((exit) => exit.id === enteringId)];
  return (
    <div className="first-person">
      <div className={`first-person-view ${enteringPlace ? `entering enter-${enteringPlace}` : ""}`}>
        {exits.map((exit, index) => {
          const art = getDoorArt(exit.roomType);
          return (
            <button key={exit.id} className={`door-exit at-${places[index]}`} disabled={enteringId !== null} onClick={() => setEnteringId(exit.id)}>
              <span className={`door ${art.passage ? "passage" : ""}`} aria-hidden="true"><img src={art.url} alt="" draggable={false} /></span>
              <span className="door-label"><strong>{exit.name}</strong>{exit.content && <em>{exit.content}</em>}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
