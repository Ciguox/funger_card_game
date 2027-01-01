import { useEffect, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { getDistantArt, getLimbArt } from "../../components/art";
import { motionMs } from "../../components/motion";
import { useEscape } from "../../components/useEscape";
import { t } from "../../i18n";

/** Lo que tarda el giro de cabeza, de ida y de vuelta: la mitad hasta quedar a oscuras y la mitad hasta ver (.look-back). */
const TURN_MS = 420;

/** El intento de girarse ante el jefe, con sus tentáculos cerrando el paso (.look-blocked). Sin animaciones se ve quieto. */
const BLOCKED_MS = 1500;
const STILL_BLOCKED_MS = 1200;

/** Parte del recorrido del jefe a partir de la que el botón avisa. Provisional. */
const DANGER_RATIO = 0.75;

/** Tamaño del jefe respecto al alto de la escena, al empezar la partida y cuando alcanza al grupo. */
const FAR_SIZE = 0.16;
const NEAR_SIZE = 2.6;

interface LookBackProps {
  bossId: string;
  /** Pasos que ha avanzado el jefe y pasos con los que irrumpe. */
  steps: number;
  limit: number;
  disabled?: boolean;
  /** Algo tapa el botón: el temblor espera a que vuelva a verse. */
  covered?: boolean;
  /** Pasos que llevaba el jefe antes de aparecer el botón, si acaba de avanzar (entrar en la sala de un combate). */
  previousSteps?: number;
  /** Extremidades del jefe que ya está delante: impiden darse la vuelta. */
  blockers?: readonly string[];
}

/**
 * Botón «Mirar atrás» y su vista: el pasillo a oscuras, con el jefe tan cerca como indique su avance. El botón tiembla
 * cuando el jefe cambia de tramo. Con el jefe ya delante, sus tentáculos obligan a volver la vista hacia él.
 */
export function LookBack({ bossId, steps, limit, disabled = false, covered = false, previousSteps = steps, blockers = [] }: LookBackProps) {
  const [view, setView] = useState<"closed" | "open" | "leaving" | "blocked">("closed");
  const buttonRef = useRef<HTMLButtonElement>(null);
  const ratio = limit > 0 ? Math.min(1, steps / limit) : 0;
  const facingBoss = blockers.length > 0;
  const danger = !facingBoss && ratio >= DANGER_RATIO;
  const stage = getStage(steps, limit);
  const seenStage = useRef(getStage(previousSteps, limit));
  const [tremors, setTremors] = useState(0);
  const close = () => setView((current) => current === "open" ? "leaving" : current);
  useEscape(close, view !== "closed");

  useEffect(() => {
    if (covered || facingBoss || seenStage.current === stage) return;
    seenStage.current = stage;
    setTremors((current) => current + 1);
  }, [covered, facingBoss, stage]);

  // La pantalla que se deja atrás también gira (estilos :root[data-look-back]).
  useEffect(() => {
    if (view === "closed") return;
    const root = document.documentElement;
    root.dataset.lookBack = view;
    return () => { delete root.dataset.lookBack; };
  }, [view]);

  useEffect(() => {
    if (view !== "leaving" && view !== "blocked") return;
    const timer = window.setTimeout(() => {
      setView("closed");
      buttonRef.current?.focus();
    }, view === "leaving" ? motionMs(TURN_MS) : motionMs(BLOCKED_MS) || STILL_BLOCKED_MS);
    return () => window.clearTimeout(timer);
  }, [view]);

  return (
    <>
      {/* Alternar de clase repite el temblor sin volver a montar el botón. */}
      <div className={`look-back-bar ${tremors === 0 ? "" : tremors % 2 === 1 ? "tremor-a" : "tremor-b"}`}>
        <button ref={buttonRef} type="button" className={`look-back-button ${danger ? "danger" : ""}`} title={danger ? t.lookBack.danger : undefined} disabled={disabled} onClick={() => setView(facingBoss ? "blocked" : "open")}>{t.lookBack.open}</button>
      </div>
      {view === "blocked" && createPortal(
        <div className="look-blocked" role="status">
          <SurroundingLimbs limbIds={blockers} />
          <p>{t.lookBack.blocked}</p>
        </div>,
        document.body,
      )}
      {(view === "open" || view === "leaving") && createPortal(
        <div className={`look-back ${view === "leaving" ? "leaving" : ""}`} role="dialog" aria-modal="true" aria-label={t.lookBack.open} onClick={close}>
          <PursuerScene bossId={bossId} ratio={ratio} />
          <div className="look-back-copy">
            <p>{t.lookBack.stages[stage]}</p>
            <button type="button" className="map-open-button" autoFocus>{t.lookBack.close}</button>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}

/** Tramo del recorrido del jefe, desde 0: decide la frase y, al cambiar, el temblor del botón. */
function getStage(steps: number, limit: number): number {
  const last = t.lookBack.stages.length - 1;
  // A un paso o menos, el jefe ataca en la próxima sala o al acabar la ronda.
  if (limit - steps <= 1) return last;
  return Math.floor((Math.max(0, steps) / limit) * last);
}

function between(value: number, from: number, to: number): number {
  return Math.max(0, Math.min(1, (value - from) / (to - from)));
}

/** Las extremidades del jefe entrando por los bordes de la pantalla, en el orden de su ficha. */
export function SurroundingLimbs({ limbIds }: { limbIds: readonly string[] }) {
  return limbIds.map((id, index) => <img key={id} className={`blocking-limb blocking-limb-${index + 1}`} src={getLimbArt(id)} alt="" draggable={false} />);
}

/** El pasillo a oscuras con el jefe; `ratio` es la parte del recorrido que lleva, de 0 a 1. */
export function PursuerScene({ bossId, ratio }: { bossId: string; ratio: number }) {
  const body = getDistantArt(bossId, "body");
  const eyes = getDistantArt(bossId, "eyes");
  const style = {
    // Cada paso lo agranda en la misma proporción: al final se nota más, como al acercarse de verdad.
    "--size": FAR_SIZE * (NEAR_SIZE / FAR_SIZE) ** ratio,
    "--shown": between(ratio, 0.18, 0.45),
    "--light": 0.14 + 0.86 * between(ratio, 0.25, 0.9),
    "--haze": `${3 * (1 - between(ratio, 0.25, 0.75))}px`,
  } as CSSProperties;
  return (
    <div className="look-back-scene" style={style} aria-hidden="true">
      <div className="look-back-pursuer">
        {body && <img className="look-back-body" src={body} alt="" draggable={false} />}
        <span className="look-back-eyes">{eyes && <img src={eyes} alt="" draggable={false} />}</span>
      </div>
    </div>
  );
}
