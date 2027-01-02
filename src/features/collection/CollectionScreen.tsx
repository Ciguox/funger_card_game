import type { KeyboardEvent } from "react";
import { BESTIARY_ENEMY_IDS } from "../../game/content/enemies";
import { t } from "../../i18n";
import { useBestiary } from "../../persistence/bestiary";
import { useCollectedCards } from "../../persistence/collection";
import { TitleModal } from "../title/TitleModal";
import { BestiaryTab } from "./BestiaryTab";
import { CardsTab, COLLECTION_CARD_IDS } from "./CardsTab";

export type CollectionTab = "cards" | "bestiary";
const TABS: CollectionTab[] = ["cards", "bestiary"];

interface CollectionScreenProps {
  tab: CollectionTab;
  onTabChange: (tab: CollectionTab) => void;
  onClose: () => void;
  onOpenSimulator: () => void;
}

/** Lo descubierto en las partidas, en dos pestañas: las cartas obtenidas y el bestiario. */
export function CollectionScreen({ tab, onTabChange, onClose, onOpenSimulator }: CollectionScreenProps) {
  const defeats = useBestiary();
  const collected = useCollectedCards();
  const counts: Record<CollectionTab, string> = {
    cards: t.collection.discovered(COLLECTION_CARD_IDS.filter((id) => collected.includes(id)).length, COLLECTION_CARD_IDS.length),
    bestiary: t.bestiary.discovered(BESTIARY_ENEMY_IDS.filter((id) => id in defeats).length, BESTIARY_ENEMY_IDS.length),
  };
  // Con las flechas se cambia de pestaña y el foco va con ella.
  const moveOnKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (step === 0) return;
    event.preventDefault();
    const next = (TABS.indexOf(tab) + step + TABS.length) % TABS.length;
    onTabChange(TABS[next]);
    event.currentTarget.querySelectorAll<HTMLButtonElement>("[role=tab]")[next]?.focus();
  };

  return (
    <TitleModal
      wide
      title={t.collection.title}
      onClose={onClose}
      actions={<button className="map-open-button" onClick={onOpenSimulator}>{t.simulator.open}</button>}
    >
      <div className="collection-bar">
        <div className="collection-tabs" role="tablist" aria-label={t.collection.title} onKeyDown={moveOnKey}>
          {TABS.map((id) => (
            <button
              key={id}
              id={`collection-tab-${id}`}
              role="tab"
              aria-selected={id === tab}
              aria-controls="collection-panel"
              tabIndex={id === tab ? 0 : -1}
              onClick={() => onTabChange(id)}
            >
              {t.collection.tabs[id]}
            </button>
          ))}
        </div>
        <p className="title-modal-note">{counts[tab]}</p>
      </div>
      <div className="collection-panel" id="collection-panel" role="tabpanel" aria-labelledby={`collection-tab-${tab}`}>
        {tab === "cards" ? <CardsTab /> : <BestiaryTab />}
      </div>
    </TitleModal>
  );
}
