import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { motionMs } from "../../components/motion";
import { useEscape } from "../../components/useEscape";
import { getEnemyDefinition } from "../../game/content/enemies";
import { t } from "../../i18n";
import { PursuerScene, SurroundingLimbs } from "../exploration/LookBack";

/** Lo que tarda en retirarse la presentación (.boss-intro.leaving). */
const EXIT_MS = 420;

interface BossArrivalProps {
  bossId: string;
  text: string;
  /** Al aceptar el combate, con la pantalla aún tapada. */
  onConfront: () => void;
  onClosed: () => void;
}

/** El jefe alcanza al grupo: tapa la pantalla hasta que el jugador le hace frente, para que se entienda el cambio. */
export function BossArrival({ bossId, text, onConfront, onClosed }: BossArrivalProps) {
  const [leaving, setLeaving] = useState(false);

  function confront() {
    if (leaving) return;
    onConfront();
    setLeaving(true);
  }

  useEscape(confront);

  useEffect(() => {
    if (!leaving) return;
    const timer = window.setTimeout(onClosed, motionMs(EXIT_MS));
    return () => window.clearTimeout(timer);
  }, [leaving]);

  return createPortal(
    <div className={`boss-intro ${leaving ? "leaving" : ""}`} role="dialog" aria-modal="true" aria-labelledby="boss-intro-title">
      <PursuerScene bossId={bossId} ratio={1} />
      <SurroundingLimbs limbIds={getEnemyDefinition(bossId).limbs ?? []} />
      <div className="look-back-copy">
        <h2 id="boss-intro-title">{t.bossArrival.title}</h2>
        <p>{text}</p>
        <button type="button" className="modal-continue-button" autoFocus onClick={confront}>{t.bossArrival.confront}</button>
      </div>
    </div>,
    document.body,
  );
}
