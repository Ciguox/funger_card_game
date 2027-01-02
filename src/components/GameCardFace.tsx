import { getCardDefinition } from "../game/content/cards";
import type { CardInstance } from "../game/model/types";
import { t } from "../i18n";
import { getCardCures, STATUS_ICONS } from "./statusEffects";

const ILLUSTRATIONS: Record<string, string> = {
  short_sword: "🗡️", basic_block: "🛡️", long_sword: "⚔️", shield: "🔰", beer: "🍺", wine: "🍷", whisky: "🥃",
  potato: "🥔", meat: "🥩", stew: "🍲", bandage: "🩹", dagger: "🔪", antidote: "🧪", green_herb: "🌿", water: "💧",
  spear: "🔱", iron_mace: "🔨", short_bow: "🏹", scimitar: "🌙", butcher_knife: "🥓", morning_star: "🌟", bone_shears: "✂️", axe: "🪓", shark_teeth: "🦈",
  ritual_spear: "🪄", war_scythe: "🌾", claymore: "🏴", eastern_sword: "🎴", blue_sin: "🔷", skeletal_arm: "🦴", crude_sword: "⚒️", sergal_spear: "🦊", miasma: "🌫️",
};

/** `ownerName` solo hace falta donde se mezclan cartas de varios dueños; `note` es otro dato breve para el pie. */
export function GameCardFace({ card, ownerName, note }: { card: CardInstance; ownerName?: string; note?: string }) {
  const definition = getCardDefinition(card.definitionId);
  const cures = getCardCures(definition);
  return (
    <>
      {definition.kind === "attack"
        ? <div className="card-header"><span className="card-stat damage-stat">{definition.maxDamage ? `${definition.damage}–${definition.maxDamage}` : definition.damage} {t.cardKinds.damage}</span><h3>{definition.name}</h3><span className="card-stat cost-stat">{definition.hungerCost > 0 ? `${definition.hungerCost} ${t.combat.resourceLabels.hunger}` : definition.consumable ? t.cardKinds.oneUse : t.cardKinds.free}</span></div>
        : <div className="card-header name-only"><h3>{definition.name}</h3></div>}
      <div className="card-illustration" aria-label={t.common.illustration(definition.name)} role="img">{ILLUSTRATIONS[definition.id] ?? "🃏"}</div>
      {cures.length > 0 && <div className="card-cures">{cures.map(({ effect, stacks }) => <span key={effect} className={`status-badge status-${effect}`} role="img" aria-label={t.cardCures.tooltip(t.statusEffects[effect].name, stacks)} title={t.cardCures.tooltip(t.statusEffects[effect].name, stacks)}>{STATUS_ICONS[effect]}{stacks === null ? "" : `×${stacks === "all" ? t.cardCures.allShort : stacks}`}</span>)}</div>}
      <p className="card-description">{definition.description}</p>
      <div className="card-footer"><span className={`card-type ${definition.kind}`}>{definition.kind === "restore" ? t.cardKinds.restore : t.cardKinds[definition.kind]}</span>{(note ?? ownerName) && <small>{note ?? ownerName}</small>}</div>
    </>
  );
}
