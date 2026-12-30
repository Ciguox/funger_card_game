import { getCardDefinition } from "../game/content/cards";
import type { CardInstance } from "../game/model/types";
import { t } from "../i18n";
import { getCardCures, STATUS_ICONS } from "./statusEffects";

const ILLUSTRATIONS: Record<string, string> = {
  short_sword: "🗡️", basic_block: "🛡️", long_sword: "⚔️", shield: "🔰", beer: "🍺", wine: "🍷", whisky: "🥃",
  potato: "🥔", meat: "🥩", stew: "🍲", bandage: "🩹", dagger: "🔪", antidote: "🧪", green_herb: "🌿", water: "💧",
};

export function GameCardFace({ card, ownerName }: { card: CardInstance; ownerName: string }) {
  const definition = getCardDefinition(card.definitionId);
  const cures = getCardCures(definition);
  const leftStat = definition.kind === "attack" ? `${definition.damage} ${t.cardKinds.damage}` : definition.kind === "block" ? t.cardKinds.defense : t.cardKinds.item;
  const rightStat = definition.kind === "attack"
    ? definition.hungerCost > 0 ? `${definition.hungerCost} ${t.combat.resourceLabels.hunger}` : definition.consumable ? t.cardKinds.oneUse : t.cardKinds.free
    : definition.kind === "block" ? t.cardKinds.block.toUpperCase() : t.cardKinds.oneUse;
  return (
    <>
      <div className="card-header"><span className={`card-stat ${definition.kind === "attack" ? "damage-stat" : "category-stat"}`}>{leftStat}</span><h3>{definition.name}</h3><span className={`card-stat ${definition.kind === "attack" ? "cost-stat" : "category-stat"}`}>{rightStat}</span></div>
      <div className="card-illustration" aria-label={`Ilustración: ${definition.name}`} role="img">{ILLUSTRATIONS[definition.id] ?? "🃏"}</div>
      {cures.length > 0 && <div className="card-cures">{cures.map(({ effect, stacks }) => <span key={effect} className={`status-badge status-${effect}`} role="img" aria-label={t.cardCures.tooltip(t.statusEffects[effect].name, stacks)} title={t.cardCures.tooltip(t.statusEffects[effect].name, stacks)}>{STATUS_ICONS[effect]}{stacks === null ? "" : `×${stacks === "all" ? t.cardCures.allShort : stacks}`}</span>)}</div>}
      <p className="card-description">{definition.description}</p>
      <div className="card-footer"><span className={`card-type ${definition.kind}`}>{definition.kind === "restore" ? t.cardKinds.restore : t.cardKinds[definition.kind]}</span><small>{ownerName}</small></div>
    </>
  );
}
