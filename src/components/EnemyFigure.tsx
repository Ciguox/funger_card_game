import type { BodyPartName } from "../game/model/types";
import { getEnemyArt } from "./art";

interface EnemyFigureProps {
  enemyId: string;
  /** Emoji que se muestra mientras el enemigo no tiene ilustración. */
  icon: string;
  label: string;
  /** Imagen de cuerpo entero en lugar de capas, donde las partes no cambian (bestiario). */
  whole?: boolean;
  /** Partes perdidas: su capa no se dibuja. */
  destroyedParts?: readonly BodyPartName[];
  /** Parte a la que se apunta. */
  aimedPart?: BodyPartName | null;
  /** Parte que acaba de recibir un golpe. */
  hitPart?: BodyPartName | null;
}

/** Ilustración de un enemigo: con una capa por parte del cuerpo en combate y de cuerpo entero en el bestiario. */
export function EnemyFigure({ enemyId, icon, label, whole = false, destroyedParts = [], aimedPart = null, hitPart = null }: EnemyFigureProps) {
  const layers = getEnemyArt(enemyId, whole ? "whole" : "layers");
  return (
    <div className="enemy-figure" role="img" aria-label={label}>
      {layers.length === 0 && <span className={`enemy-figure-icon ${hitPart ? "hit" : ""}`}>{icon}</span>}
      {layers.map(({ part, url }) => (
        <img
          key={part ?? "whole"}
          src={url}
          alt=""
          draggable={false}
          className={part ? `layer-${part} ${destroyedParts.includes(part) ? "lost" : ""} ${part === aimedPart ? "aimed" : ""} ${part === hitPart ? "hit" : ""}` : undefined}
        />
      ))}
    </div>
  );
}
