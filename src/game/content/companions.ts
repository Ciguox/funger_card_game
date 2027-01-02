import type { CompanionId } from "../model/types";
import { t } from "../../i18n";
import { TUNING } from "./tuning";

export interface CompanionDefinition {
  name: string;
  /** Ilustración provisional hasta que haya arte. */
  icon: string;
  /** Vida máxima; null: la de quien lo invoca. Siempre llega con ella entera. */
  health: number | null;
  /** Máximo de hambre; 0 si no la tiene. Ningún compañero tiene cordura. */
  hunger: number;
  /** Carta que da al llegar y al empezar cada fase del jugador, y cuántas. Se consume al usarla. */
  card: string;
  cardsPerTurn: number;
  /** Desaparece al acabar el combate. */
  temporary: boolean;
}

/** Compañeros de los hechizos (docs/diseno/hechizos.md#compañeros). Valores provisionales. */
export const COMPANIONS: Record<CompanionId, CompanionDefinition> = {
  blood_golem: { name: t.companions.blood_golem, icon: "🩸", health: null, hunger: 0, card: "unarmed_attack", cardsPerTurn: 2, temporary: true },
  zombie: { name: t.companions.zombie, icon: "🧟", health: 10, hunger: TUNING.party.bars.hunger, card: "unarmed_attack", cardsPerTurn: 1, temporary: false },
};

/** Si queda alguien vivo que no sea un compañero: sin nadie más, el grupo está perdido. */
export function hasLivingMember(party: readonly { alive: boolean; companion?: CompanionId }[]): boolean {
  return party.some((member) => member.alive && !member.companion);
}
