import { useState, type ReactNode } from "react";
import { getCharacterArt } from "../../components/art";
import { getCardDefinition } from "../../game/content/cards";
import { getCharacterDefinition } from "../../game/content/characters";
import type { PendingRoomInteraction, RecruitRequirement, RunState } from "../../game/model/types";
import { getBetrayalDelay, getRecruitError, getRecruitmentCost, getRecruitPayment, getRecruitRequirements, getRoom, toMeters, type RoomInteractionAction } from "../../game/run/run";
import { t } from "../../i18n";

interface RecruitmentModalProps {
  run: RunState;
  interaction: Extract<PendingRoomInteraction, { kind: "recruitment" }>;
  /** Aviso de desgaste al entrar en la sala, si lo hay. */
  notice: string | null;
  /** Respuesta del personaje o resultado de la última elección. */
  message: string;
  onAction: (action: RoomInteractionAction) => void;
  onClose: () => void;
}

/** Encuentro con un personaje reclutable: él a la izquierda, sobre la escena de la región, y la conversación a la derecha. */
export function RecruitmentModal({ run, interaction, notice, message, onAction, onClose }: RecruitmentModalProps) {
  const [talking, setTalking] = useState(false);
  const character = getCharacterDefinition(interaction.characterId);
  const floor = getRoom(run, interaction.roomId)?.floor ?? 0;
  const node = interaction.nodeId ? character.dialogue[interaction.nodeId] : null;
  const art = getCharacterArt(character.id);
  const betrayed = !node && run.betrayedCharacterIds.includes(character.id);
  const texts = t.exploration.recruitment;

  const betrayButton = (
    <button className="recruit-betray" onClick={() => onAction({ kind: "betray" })}>
      <strong>{texts.betray}</strong><small>{texts.betrayDetails(toMeters(getBetrayalDelay()))}</small>
    </button>
  );

  return (
    <div className="room-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="room-modal recruit-modal" role="dialog" aria-modal="true" aria-labelledby="recruit-title">
        <button className="room-modal-close" aria-label={t.common.close} onClick={onClose}>×</button>
        <div className={`recruit-portrait ${betrayed ? "betrayed" : ""}`} role="img" aria-label={t.common.portrait(character.name)}>
          {art ? <img src={art} alt="" draggable={false} /> : "🧑"}
        </div>
        <div className="room-modal-copy recruit-copy">
          <h2 id="recruit-title">{character.name}</h2>
          {notice && <p className="decay-note">{notice}</p>}
          {node && <p className={talking ? "recruit-speech" : "recruit-story"}>{talking ? node.text : character.story}</p>}
          {message && <p className={node || betrayed ? "" : "recruit-speech"} role="status">{message}</p>}
          {!node && <button className="modal-continue-button" onClick={onClose}>{t.exploration.roomBackToMap}</button>}
          {node && !talking && (
            <div className="room-interaction-options">
              <button onClick={() => setTalking(true)}><strong>{texts.talk}</strong></button>
              <button onClick={() => onAction({ kind: "dismiss" })}><strong>{texts.abandon}</strong></button>
              {betrayButton}
            </div>
          )}
          {node && talking && <DialogueOptions run={run} node={node} characterId={character.id} floor={floor} onAction={onAction} betrayButton={betrayButton} />}
        </div>
      </section>
    </div>
  );
}

interface DialogueOptionsProps {
  run: RunState;
  node: ReturnType<typeof getCharacterDefinition>["dialogue"][string];
  characterId: string;
  floor: number;
  onAction: (action: RoomInteractionAction) => void;
  betrayButton: ReactNode;
}

function DialogueOptions({ run, node, characterId, floor, onAction, betrayButton }: DialogueOptionsProps) {
  const texts = t.exploration.recruitment;
  const requirements = getRecruitRequirements(getCharacterDefinition(characterId));
  const payment = getRecruitPayment(run, characterId, floor);
  const recruitError = getRecruitError(run, characterId, payment);
  const cards = [...run.inventory, ...run.party.flatMap((member) => member.deck)];
  const paymentNames = payment.flatMap((id) => {
    const card = cards.find((item) => item.instanceId === id);
    return card ? [getCardDefinition(card.definitionId).name] : [];
  });
  // El motivo por el que no se puede reclutar se lee en la propia respuesta: en pantallas táctiles no hay `title`.
  const recruitDetail = recruitError ?? (paymentNames.length > 0 ? texts.handOver(paymentNames.join(", ")) : null);
  return (
    <div className="room-interaction-options">
      {requirements.length > 0 && node.options.some((option) => option.recruit) && (
        <div className="recruit-requirements">
          <h3>{texts.requirements}</h3>
          {requirements.map((requirement, index) => <p key={index}>{describeRequirement(run, characterId, requirement, floor)}</p>)}
        </div>
      )}
      {node.options.map((option, optionIndex) => (
        <button key={optionIndex} disabled={option.recruit && recruitError !== null} onClick={() => onAction({ kind: "dialogue", optionIndex })}>
          <strong>{option.text}</strong>{option.recruit && recruitDetail && <small>{recruitDetail}</small>}
        </button>
      ))}
      {betrayButton}
    </div>
  );
}

function describeRequirement(run: RunState, characterId: string, requirement: RecruitRequirement, floor: number): string {
  const texts = t.exploration.recruitRequirements;
  switch (requirement.kind) {
    case "giveRestore": return texts.giveRestore(requirement.amount ?? getRecruitmentCost(floor));
    case "giveCard": return texts.giveCard(getCardDefinition(requirement.definitionId).name);
    case "floor": return texts.floor(requirement.floor + 1);
    case "encounters": return texts.encounters(requirement.count, run.characterEncounters[characterId] ?? 0);
  }
}
