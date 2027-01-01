import type { CSSProperties, HTMLAttributes } from "react";
import type { CharacterState, ResourceKind } from "../game/model/types";
import { getStatusEffects } from "../game/engine/statusEffects";
import { t } from "../i18n";
import { getCharacterArt } from "./art";
import { animationOffset, getStatusDescription, getStatusLabel, type StatusTransitions } from "./statusEffects";

export interface PartyVisualEffect {
  id: number;
  kind: "resource" | "physical";
  resource?: ResourceKind;
}

interface PartyCharacterCardProps extends HTMLAttributes<HTMLElement> {
  character: CharacterState;
  visualEffect?: PartyVisualEffect | PartyVisualEffect[];
  statusTransitions?: StatusTransitions;
}

export function PartyCharacterCard({ character, visualEffect, statusTransitions, className = "", children, ...articleProps }: PartyCharacterCardProps) {
  const visualEffects = visualEffect ? Array.isArray(visualEffect) ? visualEffect : [visualEffect] : [];
  const art = getCharacterArt(character.id);
  return (
    <article className={`panel party-character-card party-card ${character.alive ? "" : "fallen"} ${className}`} {...articleProps}>
      {visualEffects.map((effect) => <span key={effect.id} className={`party-card-effect party-card-effect-${effect.kind} ${effect.resource ? `resource-${effect.resource}` : ""}`} style={{ "--burst-turn": `${(effect.id * 53) % 360}deg` } as CSSProperties} aria-hidden="true">{Array.from({ length: 9 }, (_, index) => <i key={index} />)}</span>)}
      <div className={`party-character-portrait ${art ? "has-portrait" : ""}`} role="img" aria-label={t.common.portrait(character.name)}>{art ? <img src={art} alt="" draggable={false} /> : "🧑"}</div>
      <div className="party-character-content">
        <h2><span className="party-character-name">{character.name}</span>
          <span className="party-character-status">
          {getStatusEffects(character).map((effect) => {
            const changedAt = statusTransitions?.changedAt[effect.id];
            return <span key={effect.id} className={`status-badge status-${effect.id} ${changedAt ? "status-changed" : ""}`} style={changedAt ? { animationDelay: animationOffset(changedAt) } : undefined} role="img" aria-label={t.statusEffects[effect.id].name} title={`${t.statusEffects[effect.id].name}: ${getStatusDescription(effect, character)}`}>{getStatusLabel(effect, character)}</span>;
          })}
          {statusTransitions?.removed.map(({ effect, at }) => <span key={`fading-${effect.id}-${at}`} className={`status-badge status-${effect.id} status-fading`} style={{ animationDelay: animationOffset(at) }} aria-hidden="true">{getStatusLabel(effect, character)}</span>)}
          </span>
        </h2>
        <PartyResource label={t.resourceLabels.health} current={character.health.current} max={character.health.max} color="red" />
        <PartyResource label={t.resourceLabels.hunger} current={character.hunger.current} max={character.hunger.max} color="gold" />
        <PartyResource label={t.resourceLabels.sanity} current={character.sanity.current} max={character.sanity.max} color="blue" />
      </div>
      {children}
    </article>
  );
}

export function EmptyPartySlot() {
  return <article className="panel party-character-card party-card empty-party-slot" aria-label={t.common.emptyPartySlot}><div className="party-character-portrait" aria-hidden="true">＋</div></article>;
}

function PartyResource({ label, current, max, color }: { label: string; current: number; max: number; color: string }) {
  return (
    <div className="resource-row party-character-resource">
      <div className="resource-label"><span>{label}</span><strong>{current}/{max}</strong></div>
      <div className="meter"><span className={`meter-fill ${color}`} style={{ width: `${max > 0 ? (current / max) * 100 : 0}%` }} /></div>
    </div>
  );
}
