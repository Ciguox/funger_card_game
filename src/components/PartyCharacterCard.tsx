import type { CSSProperties, HTMLAttributes } from "react";
import type { CharacterState, ResourceKind } from "../game/model/types";
import { t } from "../i18n";

interface PartyVisualEffect {
  id: number;
  kind: "resource" | "physical";
  resource?: ResourceKind;
}

interface PartyCharacterCardProps extends HTMLAttributes<HTMLElement> {
  character: CharacterState;
  visualEffect?: PartyVisualEffect | PartyVisualEffect[];
}

export function PartyCharacterCard({ character, visualEffect, className = "", ...articleProps }: PartyCharacterCardProps) {
  const visualEffects = visualEffect ? Array.isArray(visualEffect) ? visualEffect : [visualEffect] : [];
  return (
    <article className={`panel party-character-card party-card ${character.alive ? "" : "fallen"} ${className}`} {...articleProps}>
      {visualEffects.map((effect) => <span key={effect.id} className={`party-card-effect party-card-effect-${effect.kind} ${effect.resource ? `resource-${effect.resource}` : ""}`} style={{ "--burst-turn": `${(effect.id * 53) % 360}deg` } as CSSProperties} aria-hidden="true">{Array.from({ length: 9 }, (_, index) => <i key={index} />)}</span>)}
      <div className="party-character-portrait" aria-label={t.common.portrait(character.name)}>🧑</div>
      <div className="party-character-content">
        <h2>{character.name}{character.bleeding && <span className="bleed-icon" role="img" aria-label={t.bleeding} title={t.bleeding}>🩸</span>}
          {character.defense.armor > 0 && <span className="defense-badge" title={t.defense.armor(character.defense.armor)}>🛡{character.defense.armor}</span>}
          {character.defense.charges > 0 && <span className="defense-badge" title={t.defense.charges(Math.round(character.defense.percentage * 100), character.defense.charges)}>{character.defense.percentage === 0.5 ? "½" : `${Math.round(character.defense.percentage * 100)}%`}×{character.defense.charges}</span>}
        </h2>
        <PartyResource label={t.resourceLabels.health} current={character.health.current} max={character.health.max} color="red" />
        <PartyResource label={t.resourceLabels.hunger} current={character.hunger.current} max={character.hunger.max} color="gold" />
        <PartyResource label={t.resourceLabels.sanity} current={character.sanity.current} max={character.sanity.max} color="blue" />
      </div>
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
