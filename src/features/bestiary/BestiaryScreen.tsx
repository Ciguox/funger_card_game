import { useState, type CSSProperties, type KeyboardEvent } from "react";
import { EnemyFigure } from "../../components/EnemyFigure";
import { getCardDefinition } from "../../game/content/cards";
import { describeEnemyEffect, ENEMY_ACTIONS } from "../../game/content/enemyActions";
import { BESTIARY_ENEMY_IDS, getEnemyDefinition, getPartName } from "../../game/content/enemies";
import type { BodyPartName, EnemyDefinition } from "../../game/model/types";
import { t } from "../../i18n";
import { useBestiary } from "../../persistence/bestiary";
import { useSettings } from "../../persistence/settings";
import { TitleModal } from "../title/TitleModal";

const PARTS: BodyPartName[] = ["head", "torso", "legs"];

interface BestiaryScreenProps {
  onClose: () => void;
  onOpenSimulator: () => void;
}

/**
 * Lista de enemigos a la izquierda y, a la derecha, la carta del elegido: por delante su ilustración con las partes
 * del cuerpo y por detrás su ficha; al pulsarla gira. Solo se ven los derrotados en partidas reales (en modo
 * desarrollador, todos); los demás aparecen como «???».
 */
export function BestiaryScreen({ onClose, onOpenSimulator }: BestiaryScreenProps) {
  const defeats = useBestiary();
  const { devMode } = useSettings();
  const found = BESTIARY_ENEMY_IDS.filter((id) => defeats[id]).length;
  const [selectedId, setSelectedId] = useState(BESTIARY_ENEMY_IDS[0]);
  // Medias vueltas acumuladas: la carta gira siempre en el mismo sentido (horario visto desde arriba).
  const [turns, setTurns] = useState(0);
  const isUnlocked = (id: string) => devMode || Boolean(defeats[id]);
  const selected = getEnemyDefinition(selectedId);

  return (
    <TitleModal
      wide
      title={t.bestiary.title}
      onClose={onClose}
      actions={<button className="map-open-button" onClick={onOpenSimulator}>{t.simulator.open}</button>}
    >
      <p className="title-modal-note">{t.bestiary.discovered(found, BESTIARY_ENEMY_IDS.length)}</p>
      <div className="bestiary-layout">
        <nav className="bestiary-list" aria-label={t.bestiary.title}>
          {BESTIARY_ENEMY_IDS.map((id) => (
            <button key={id} aria-pressed={id === selectedId} onClick={() => setSelectedId(id)}>
              <span>{isUnlocked(id) ? getEnemyDefinition(id).name : t.bestiary.locked}</span>
            </button>
          ))}
        </nav>
        {isUnlocked(selectedId)
          ? <BestiaryCard key={selectedId} enemy={selected} defeats={defeats[selectedId] ?? 0} turns={turns} onFlip={() => setTurns((current) => current + 1)} />
          : (
            <article className="bestiary-entry locked" aria-label={t.bestiary.locked}>
              <div className="bestiary-silhouette" aria-hidden="true">?</div>
              <h2>{t.bestiary.locked}</h2>
              <p>{t.bestiary.lockedHint}</p>
            </article>
          )}
      </div>
    </TitleModal>
  );
}

interface BestiaryCardProps {
  enemy: EnemyDefinition;
  defeats: number;
  turns: number;
  onFlip: () => void;
}

/** Carta que gira en horizontal entre la ilustración (delante) y la ficha (detrás). */
function BestiaryCard({ enemy, defeats, turns, onFlip }: BestiaryCardProps) {
  const flipped = turns % 2 === 1;
  const flipOnKey = (event: KeyboardEvent) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    onFlip();
  };
  return (
    <div
      className="bestiary-card"
      style={{ "--turn": `${turns * -180}deg` } as CSSProperties}
      role="button"
      tabIndex={0}
      aria-pressed={flipped}
      aria-label={t.bestiary.flip(enemy.name)}
      onClick={onFlip}
      onKeyDown={flipOnKey}
    >
      <div className="bestiary-card-inner">
        <article className="bestiary-entry bestiary-card-front" aria-label={enemy.name} aria-hidden={flipped}>
          <span className="eyebrow">{t.enemies.categories[enemy.category]}</span>
          <h2>{enemy.name}</h2>
          <div className="bestiary-figure">
            <EnemyFigure whole enemyId={enemy.id} icon={enemy.icon} label={t.common.illustration(enemy.name)} />
            <ul className="bestiary-figure-parts">
              {PARTS.filter((part) => enemy.parts[part] > 0).map((part) => (
                <li key={part} className={`bestiary-figure-part ${part}`}><span>{getPartName(enemy, part)}</span><strong>{enemy.parts[part]}</strong></li>
              ))}
            </ul>
          </div>
          <p className="bestiary-defeats">{t.bestiary.defeated(defeats)}</p>
        </article>
        <article className="bestiary-entry bestiary-card-back" aria-label={t.bestiary.details(enemy.name)} aria-hidden={!flipped}>
          {/* El desplazamiento va por dentro, para que la esquina doblada quede fija en la cara. */}
          <div className="bestiary-card-scroll"><BestiaryDetails enemy={enemy} /></div>
        </article>
      </div>
    </div>
  );
}

function BestiaryDetails({ enemy }: { enemy: EnemyDefinition }) {
  const totalWeight = enemy.actions.reduce((sum, item) => sum + item.weight, 0);
  const totalLoot = enemy.lootPool?.reduce((sum, item) => sum + item.weight, 0) ?? 0;
  return (
    <>
      <h2>{enemy.name}</h2>

      {enemy.limbs && <h3>{t.bestiary.limbs}</h3>}
      {enemy.limbs && (
        <ul className="bestiary-actions">
          {enemy.limbs.map(getEnemyDefinition).map(({ id, name, actions, parts, limb }) => (
            <li key={id}>
              <span aria-hidden="true">{ENEMY_ACTIONS[actions[0].action].icon}</span>
              <strong>{name}</strong>
              <em>{t.enemyIntents[actions[0].action].label}</em>
              <small>{describeEnemyEffect(ENEMY_ACTIONS[actions[0].action].effect)}</small>
              {limb && <small>{t.bestiary.limbStats(parts.torso, limb.recharge, limb.regeneration)}</small>}
            </li>
          ))}
        </ul>
      )}

      {enemy.actions.length > 0 && <h3>{t.bestiary.actions}</h3>}
      {enemy.actions.length > 0 && <ul className="bestiary-actions">
        {enemy.actions.map(({ action, weight }) => (
          <li key={action}>
            <span aria-hidden="true">{ENEMY_ACTIONS[action].icon}</span>
            <strong>{t.enemyIntents[action].label}</strong>
            <em>{Math.round((weight / totalWeight) * 100)}%</em>
            <small>{describeEnemyEffect(ENEMY_ACTIONS[action].effect)}</small>
          </li>
        ))}
        {enemy.rageAction && (
          <li className="bestiary-rage">
            <span aria-hidden="true">{ENEMY_ACTIONS[enemy.rageAction].icon}</span>
            <strong>{t.bestiary.rage(t.enemyIntents[enemy.rageAction].label)}</strong>
            <small>{describeEnemyEffect(ENEMY_ACTIONS[enemy.rageAction].effect)}</small>
          </li>
        )}
      </ul>}

      <h3>{t.bestiary.loot}</h3>
      <p className="bestiary-loot">
        {enemy.lootPool?.length
          ? enemy.lootPool.map((entry) => `${getCardDefinition(entry.definitionId).name} ${Math.round((entry.weight / totalLoot) * 100)}%`).join(" · ")
          : t.bestiary.noLoot}
      </p>
    </>
  );
}
