import { GameCardFace } from "../../components/GameCardFace";
import { CARD_DEFINITIONS } from "../../game/content/cards";
import type { CardDefinition } from "../../game/model/types";
import { t } from "../../i18n";
import { useCollectedCards } from "../../persistence/collection";
import { useSettings } from "../../persistence/settings";

/** Armas, bloqueos, accesorios y consumibles, en ese orden; dentro de cada grupo, el del catálogo. */
const getGroup = (card: CardDefinition) => card.consumable ? 3 : card.kind === "accessory" ? 2 : card.kind === "block" ? 1 : 0;
export const COLLECTION_CARD_IDS = Object.values(CARD_DEFINITIONS).sort((a, b) => getGroup(a) - getGroup(b)).map((card) => card.id);

/** Todas las cartas del catálogo; las que el grupo no ha tenido nunca se ven tapadas (en modo desarrollador, ninguna). */
export function CardsTab() {
  const collected = useCollectedCards();
  const { devMode } = useSettings();
  return (
    <ul className="collection-cards">
      {COLLECTION_CARD_IDS.map((id) => devMode || collected.includes(id)
        ? (
          <li key={id} className="card-preview collection-card" aria-label={CARD_DEFINITIONS[id].name}>
            <GameCardFace card={{ instanceId: id, definitionId: id, ownerId: "collection" }} />
          </li>
        )
        : <li key={id} className="card-preview collection-card locked" aria-label={t.collection.locked}><span className="bestiary-silhouette" aria-hidden="true">?</span></li>)}
    </ul>
  );
}
