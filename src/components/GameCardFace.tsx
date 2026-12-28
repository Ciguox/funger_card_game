import { getCardDefinition } from "../game/content/cards";
import type { CardInstance } from "../game/model/types";

const ILLUSTRATIONS: Record<string, string> = {
  short_sword: "🗡️", basic_block: "🛡️", beer: "🍺", wine: "🍷", whisky: "🥃",
  potato: "🥔", meat: "🥩", stew: "🍲", bandage: "🩹", dagger: "🔪",
};

export function GameCardFace({ card, ownerName }: { card: CardInstance; ownerName: string }) {
  const definition = getCardDefinition(card.definitionId);
  const leftStat = definition.kind === "attack" ? `${definition.damage} DMG` : definition.kind === "block" ? "DEFENSA" : "OBJETO";
  const rightStat = definition.kind === "attack"
    ? definition.hungerCost > 0 ? `${definition.hungerCost} HAMBRE` : definition.consumable ? "1 USO" : "GRATIS"
    : definition.kind === "block" ? "BLOQUEO" : "1 USO";
  return (
    <>
      <div className="card-header"><span className={`card-stat ${definition.kind === "attack" ? "damage-stat" : "category-stat"}`}>{leftStat}</span><h3>{definition.name}</h3><span className={`card-stat ${definition.kind === "attack" ? "cost-stat" : "category-stat"}`}>{rightStat}</span></div>
      <div className="card-illustration" aria-label={`Ilustración: ${definition.name}`} role="img">{ILLUSTRATIONS[definition.id] ?? "🃏"}</div>
      <p className="card-description">{definition.description}</p>
      <div className="card-footer"><span className={`card-type ${definition.kind}`}>{definition.kind === "attack" ? "Ataque" : definition.kind === "block" ? "Bloqueo" : "Consumible"}</span><small>{ownerName}</small></div>
    </>
  );
}
