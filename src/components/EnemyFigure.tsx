import { useLayoutEffect, useRef, useState } from "react";
import type { BodyPartName } from "../game/model/types";
import { getEnemyArt, getLimbArt } from "./art";
import { motionMs } from "./motion";

/** Lo que tarda en desvanecerse una copia (.layer-limb.leaving). */
const LIMB_EXIT_MS = 350;
const NO_LIMBS: readonly FigureLimb[] = [];

/** Extremidad de la figura y cómo se ve ahora. */
export interface FigureLimb {
  /** Su sitio en la figura. */
  key: string;
  definitionId: string;
  /** Posición en la ficha de su dueño, desde 0. */
  index: number;
  /** En el sitio de atrás: girada y detrás del cuerpo (ilusiones). */
  behind: boolean;
  /** Acaba de aparecer. */
  entering: boolean;
  lost: boolean;
  aimed: boolean;
  /** Golpe recibido o dado: cada uno, con su id, repite la animación. */
  hitId: number | null;
  strikeId: number | null;
}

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
  /** Identifica ese golpe, para repetir la animación con el siguiente. */
  hitId?: number | null;
  /** Extremidades que se dibujan con el cuerpo. */
  limbs?: readonly FigureLimb[];
}

/** Extremidades que acaban de dejar su sitio, para desvanecerlas en lugar de quitarlas de golpe. */
function useLeavingLimbs(limbs: readonly FigureLimb[]): FigureLimb[] {
  const previous = useRef(limbs);
  const [leaving, setLeaving] = useState<FigureLimb[]>([]);
  useLayoutEffect(() => {
    const gone = previous.current.filter((old) => !old.lost && !limbs.some((limb) => limb.key === old.key));
    previous.current = limbs;
    if (gone.length === 0) return;
    setLeaving((current) => [...current, ...gone]);
    window.setTimeout(() => setLeaving((current) => current.filter((limb) => !gone.includes(limb))), motionMs(LIMB_EXIT_MS));
  }, [limbs]);
  // Si vuelve a aparecer mientras se iba, manda la nueva.
  return leaving.filter((old) => !limbs.some((limb) => limb.key === old.key));
}

/** Ilustración de un enemigo: con una capa por parte del cuerpo en combate y de cuerpo entero en el bestiario. */
export function EnemyFigure({ enemyId, icon, label, whole = false, destroyedParts = [], aimedPart = null, hitPart = null, hitId: bodyHitId = null, limbs = NO_LIMBS }: EnemyFigureProps) {
  const layers = getEnemyArt(enemyId, whole ? "whole" : "layers");
  const leavingLimbs = useLeavingLimbs(limbs);
  return (
    <div className="enemy-figure" role="img" aria-label={label}>
      {layers.length === 0 && <span className={`enemy-figure-icon ${hitPart ? "hit" : ""}`}>{icon}</span>}
      {layers.map(({ part, url }) => (
        <img
          key={`${part ?? "whole"}-${(part === null || part === hitPart) && bodyHitId !== null ? bodyHitId : ""}`}
          src={url}
          alt=""
          draggable={false}
          className={part ? `layer-${part} ${destroyedParts.includes(part) ? "lost" : ""} ${part === aimedPart ? "aimed" : ""} ${part === hitPart ? "hit" : ""}` : `${aimedPart ? "aimed" : ""} ${hitPart ? "hit" : ""}`}
        />
      ))}
      {limbs.map(({ key, definitionId, index, behind, entering, lost, aimed, hitId, strikeId }) => {
        const url = getLimbArt(definitionId);
        return url && <img key={`${key}-${hitId ?? strikeId ?? ""}`} src={url} alt="" draggable={false} className={`layer-limb layer-limb-${index + 1} ${behind ? "behind" : ""} ${entering ? "entering" : ""} ${lost ? "lost" : ""} ${aimed ? "aimed" : ""} ${hitId !== null ? "hit" : ""} ${strikeId !== null ? "striking" : ""}`} />;
      })}
      {leavingLimbs.map(({ key, definitionId, index, behind }) => (
        <img key={`leaving-${key}`} src={getLimbArt(definitionId)} alt="" draggable={false} className={`layer-limb layer-limb-${index + 1} ${behind ? "behind" : ""} leaving`} />
      ))}
    </div>
  );
}
