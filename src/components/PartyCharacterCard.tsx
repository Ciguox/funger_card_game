import type { HTMLAttributes } from "react";
import type { CharacterState } from "../game/model/types";

interface PartyCharacterCardProps extends HTMLAttributes<HTMLElement> {
  character: CharacterState;
}

export function PartyCharacterCard({ character, className = "", ...articleProps }: PartyCharacterCardProps) {
  return (
    <article className={`panel party-character-card party-card ${character.alive ? "" : "fallen"} ${className}`} {...articleProps}>
      <div className="party-character-portrait" aria-label={`Retrato de ${character.name}`}>🧑</div>
      <div className="party-character-content">
        <h2>{character.name}{character.bleeding && <span className="bleed-icon" role="img" aria-label="Sangrado" title="Sangrado: recibe 1 de daño al comenzar cada fase del jugador.">🩸</span>}</h2>
        <PartyResource label="Vida" current={character.health.current} max={character.health.max} color="red" />
        <PartyResource label="Hambre" current={character.hunger.current} max={character.hunger.max} color="gold" />
        <PartyResource label="Cordura" current={character.sanity.current} max={character.sanity.max} color="blue" />
      </div>
    </article>
  );
}

export function EmptyPartySlot() {
  return <article className="panel party-character-card party-card empty-party-slot" aria-label="Hueco vacío de party"><div className="party-character-portrait" aria-hidden="true">＋</div></article>;
}

function PartyResource({ label, current, max, color }: { label: string; current: number; max: number; color: string }) {
  return (
    <div className="resource-row party-character-resource">
      <div className="resource-label"><span>{label}</span><strong>{current}/{max}</strong></div>
      <div className="meter"><span className={`meter-fill ${color}`} style={{ width: `${max > 0 ? (current / max) * 100 : 0}%` }} /></div>
    </div>
  );
}
