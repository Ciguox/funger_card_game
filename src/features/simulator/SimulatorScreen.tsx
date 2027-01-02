import { useState } from "react";
import { CARD_DEFINITIONS, getCardDefinition } from "../../game/content/cards";
import { BESTIARY_ENEMY_IDS, getEnemyDefinition, PURSUER_BOSS_ID } from "../../game/content/enemies";
import { MAX_DECK_SIZE, MAX_PARTY_SIZE } from "../../game/content/items";
import { TUNING } from "../../game/content/tuning";
import type { CharacterState, CombatSetupEnemy, ResourceKind } from "../../game/model/types";
import {
  addSimulatorCard,
  buildSimulatorEnemies,
  buildSimulatorParty,
  createSimulatorMember,
  MAX_SIMULATOR_ENEMIES,
  SIMULATOR_CHARACTERS,
  type SimulatorMember,
} from "../../game/simulator/simulator";
import { t } from "../../i18n";
import { useBestiary } from "../../persistence/bestiary";
import { useCollectedCards } from "../../persistence/collection";
import { useSettings } from "../../persistence/settings";
import { CombatScreen } from "../combat/CombatScreen";
import { TitleModal } from "../title/TitleModal";

const RESOURCES: ResourceKind[] = ["health", "hunger", "sanity"];
const CARD_IDS = Object.keys(CARD_DEFINITIONS);
const CHARACTER_IDS = Object.keys(SIMULATOR_CHARACTERS);

interface SimulatorScreenProps {
  onClose: () => void;
  /** Vuelve a la colección, desde la que se abre. */
  onBack: () => void;
}

/** Combate de práctica con el grupo y los enemigos que elija el jugador; no cuenta para la colección. */
export function SimulatorScreen({ onClose, onBack }: SimulatorScreenProps) {
  const defeats = useBestiary();
  const { devMode } = useSettings();
  const enemyOptions = devMode ? BESTIARY_ENEMY_IDS : BESTIARY_ENEMY_IDS.filter((id) => defeats[id]);
  const [members, setMembers] = useState<SimulatorMember[]>(() => [createSimulatorMember("explorer")]);
  const [newMemberId, setNewMemberId] = useState(CHARACTER_IDS[0]);
  const [enemyIds, setEnemyIds] = useState<string[]>([]);
  const [newEnemyId, setNewEnemyId] = useState("");
  const [battle, setBattle] = useState<{ party: CharacterState[]; enemies: CombatSetupEnemy[]; seed: number } | null>(null);
  const [lastVictory, setLastVictory] = useState<boolean | null>(null);
  const selectedEnemyId = enemyOptions.includes(newEnemyId) ? newEnemyId : enemyOptions[0];
  const bossChosen = enemyIds.includes(PURSUER_BOSS_ID);

  const updateMember = (index: number, member: SimulatorMember) => setMembers((current) => current.map((item, position) => position === index ? member : item));

  if (battle) {
    return (
      // El combate cubre toda la pantalla sobre el título, que sigue montado debajo.
      <div className="simulator-battle">
        <CombatScreen
          roomTitle={t.simulator.title}
          party={battle.party}
          enemies={battle.enemies}
          seed={battle.seed}
          isBossFight={bossChosen}
          finishLabel={t.simulator.backToSetup}
          inventoryCount={0}
          onLootToInventory={() => true}
          onFinish={(result) => { setLastVictory(result === "victory"); setBattle(null); }}
        />
      </div>
    );
  }

  return (
    <TitleModal
      wide
      title={t.simulator.title}
      onClose={onClose}
      actions={<button className="map-open-button" onClick={onBack}>{t.simulator.back}</button>}
    >
      <p className="title-modal-note">{t.simulator.hint}</p>

      <section className="panel simulator-section" aria-label={t.simulator.party}>
        <h2>{t.simulator.party}</h2>
        <div className="simulator-members">
          {members.map((member, index) => (
            <MemberEditor
              key={index}
              member={member}
              canRemove={members.length > 1}
              onChange={(next) => updateMember(index, next)}
              onRemove={() => setMembers((current) => current.filter((_, position) => position !== index))}
            />
          ))}
        </div>
        {members.length < MAX_PARTY_SIZE && (
          <div className="simulator-row">
            <select aria-label={t.simulator.addMember} value={newMemberId} onChange={(event) => setNewMemberId(event.target.value)}>
              {CHARACTER_IDS.map((id) => <option key={id} value={id}>{SIMULATOR_CHARACTERS[id].name}</option>)}
            </select>
            <button className="map-open-button" onClick={() => setMembers((current) => [...current, createSimulatorMember(newMemberId)])}>{t.simulator.addMember}</button>
          </div>
        )}
      </section>

      <section className="panel simulator-section" aria-label={t.simulator.enemies}>
        <h2>{t.simulator.enemies}</h2>
        {enemyOptions.length === 0 ? <p>{t.simulator.noEnemies}</p> : (
          <>
            <div className="simulator-chips">
              {enemyIds.map((id, index) => {
                const name = getEnemyDefinition(id).name;
                return <button key={`${id}-${index}`} aria-label={t.simulator.removeEnemy(name)} onClick={() => setEnemyIds((current) => current.filter((_, position) => position !== index))}>{name} ×</button>;
              })}
            </div>
            {bossChosen && <p className="simulator-note">{t.simulator.bossRoom}</p>}
            {!bossChosen && enemyIds.length < MAX_SIMULATOR_ENEMIES && (
              <div className="simulator-row">
                <select aria-label={t.simulator.addEnemy} value={selectedEnemyId} onChange={(event) => setNewEnemyId(event.target.value)}>
                  {enemyOptions.map((id) => <option key={id} value={id}>{getEnemyDefinition(id).name}</option>)}
                </select>
                <button
                  className="map-open-button"
                  onClick={() => setEnemyIds((current) => selectedEnemyId === PURSUER_BOSS_ID ? [PURSUER_BOSS_ID] : [...current, selectedEnemyId])}
                >
                  {t.simulator.addEnemy}
                </button>
              </div>
            )}
          </>
        )}
      </section>

      <div className="simulator-footer">
        {lastVictory !== null && <p role="status">{t.simulator.result(lastVictory)}</p>}
        <button
          className="title-start-button"
          disabled={enemyIds.length === 0}
          onClick={() => setBattle({ party: buildSimulatorParty(members), enemies: buildSimulatorEnemies(enemyIds), seed: Date.now() >>> 0 })}
        >
          {t.simulator.play}
        </button>
      </div>
    </TitleModal>
  );
}

interface MemberEditorProps {
  member: SimulatorMember;
  canRemove: boolean;
  onChange: (member: SimulatorMember) => void;
  onRemove: () => void;
}

function MemberEditor({ member, canRemove, onChange, onRemove }: MemberEditorProps) {
  const collected = useCollectedCards();
  const { devMode } = useSettings();
  const cardOptions = devMode ? CARD_IDS : CARD_IDS.filter((id) => collected.includes(id));
  const [cardId, setCardId] = useState("");
  const selectedCardId = cardOptions.includes(cardId) ? cardId : cardOptions[0];
  return (
    <article className="simulator-member" aria-label={member.name}>
      <div className="simulator-row">
        <strong>{member.name}</strong>
        {canRemove && <button className="map-open-button" onClick={onRemove}>{t.simulator.removeMember(member.name)}</button>}
      </div>
      <div className="simulator-row">
        {RESOURCES.map((resource) => (
          <label key={resource} className="simulator-resource">
            {t.resourceLabels[resource]}
            <input
              type="number"
              min={resource === "health" ? 1 : 0}
              max={TUNING.party.bars[resource]}
              value={member.resources[resource]}
              onChange={(event) => onChange({ ...member, resources: { ...member.resources, [resource]: Math.max(0, Math.min(TUNING.party.bars[resource], Number(event.target.value))) } })}
            />
          </label>
        ))}
      </div>
      <span className="eyebrow">{t.simulator.deck(member.deck.length, MAX_DECK_SIZE)}</span>
      <div className="simulator-chips">
        {member.deck.map((id, index) => {
          const name = getCardDefinition(id).name;
          return <button key={`${id}-${index}`} aria-label={t.simulator.removeCard(name)} onClick={() => onChange({ ...member, deck: member.deck.filter((_, position) => position !== index) })}>{name} ×</button>;
        })}
      </div>
      {member.deck.length < MAX_DECK_SIZE && cardOptions.length > 0 && (
        <div className="simulator-row">
          <select aria-label={t.simulator.addCard} value={selectedCardId} onChange={(event) => setCardId(event.target.value)}>
            {cardOptions.map((id) => <option key={id} value={id}>{CARD_DEFINITIONS[id].name}</option>)}
          </select>
          <button className="map-open-button" onClick={() => onChange(addSimulatorCard(member, selectedCardId))}>{t.simulator.addCard}</button>
        </div>
      )}
    </article>
  );
}
