import { getCardDefinition } from "../game/content/cards";
import type { CardDefinition, CardInstance } from "../game/model/types";
import { t } from "../i18n";
import { getCardCures, STATUS_ICONS } from "./statusEffects";

const ILLUSTRATIONS: Record<string, string> = {
  short_sword: "🗡️", basic_block: "🛡️", long_sword: "⚔️", shield: "🔰", beer: "🍺", wine: "🍷", whisky: "🥃",
  potato: "🥔", meat: "🥩", stew: "🍲", bandage: "🩹", dagger: "🔪", antidote: "🧪", green_herb: "🌿", water: "💧",
  spear: "🔱", iron_mace: "🔨", short_bow: "🏹", scimitar: "🌙", butcher_knife: "🥓", morning_star: "🌟", bone_shears: "✂️", axe: "🪓", shark_teeth: "🦈",
  ritual_spear: "🪄", war_scythe: "🌾", claymore: "🏴", eastern_sword: "🎴", blue_sin: "🔷", skeletal_arm: "🦴", crude_sword: "⚒️", sergal_spear: "🦊", miasma: "🌫️",
  unarmed_attack: "👊", fire_bolt: "🔥", dark_orb: "🔮", inflict_wounds: "🩻", summon_elemental: "🗿", necromancy: "💀", pheromones: "🌸", loving_whispers: "💗", healing_whispers: "💞", call_swarm: "🦟", call_crows: "🪶", call_plague: "🐀",
  defensive_stance: "🧱", quick_attack: "💨", counterattack: "🤺", low_kick: "🦵", devour: "🍖", war_cry: "📣", marksmanship: "🎯", steal: "🧤", on_guard: "⚜️", sprint: "👟",
};

/** Lo que cuesta usar la carta, o null si no cuesta ninguna barra. */
function getCost(card: CardInstance, definition: CardDefinition): string | null {
  const labels = t.combat.resourceLabels;
  if (definition.kind === "summon") return `${definition.healthCost} ${labels.health}`;
  if (definition.kind === "block" || definition.kind === "skill" || definition.kind === "steal") return null;
  if (definition.sanityCost) return `${definition.sanityCost} ${labels.sanity}`;
  return definition.kind === "attack" && definition.hungerCost > 0 && !card.free ? `${definition.hungerCost} ${labels.hunger}` : null;
}

function getTypeLabel(definition: CardDefinition): string {
  if (definition.kind === "attack") return t.attackFamilies[definition.family];
  if (isSupportSpell(definition)) return t.attackFamilies.spell;
  if (definition.kind === "skill" || definition.kind === "steal" || definition.kind === "lure") return t.attackFamilies.skill;
  return definition.kind === "block" ? t.cardKinds.block : t.cardKinds.restore;
}

/** Hechizos que no atacan: su cabecera muestra solo el coste. */
function isSupportSpell(definition: CardDefinition): boolean {
  return definition.kind === "summon" || definition.kind === "raise" || (definition.kind === "lure" && definition.family === "spell") || (definition.kind === "restore" && definition.sanityCost !== undefined);
}

/** `ownerName` solo hace falta donde se mezclan cartas de varios dueños; `note` es otro dato breve para el pie. */
export function GameCardFace({ card, ownerName, note }: { card: CardInstance; ownerName?: string; note?: string }) {
  const definition = getCardDefinition(card.definitionId);
  const cures = getCardCures(definition);
  return (
    <>
      {definition.kind === "attack"
        ? <div className="card-header"><span className="card-stat damage-stat">{!definition.destroys && `${definition.maxDamage ? `${definition.damage}/${definition.maxDamage}` : definition.damage} ${t.cardKinds.damage}`}</span><h3>{definition.name}</h3><span className="card-stat cost-stat">{getCost(card, definition) ?? (definition.consumable ? t.cardKinds.oneUse : t.cardKinds.free)}</span></div>
        : isSupportSpell(definition)
          ? <div className="card-header"><span /><h3>{definition.name}</h3><span className="card-stat cost-stat">{getCost(card, definition)}</span></div>
        : <div className="card-header name-only"><h3>{definition.name}</h3></div>}
      <div className="card-illustration" aria-label={t.common.illustration(definition.name)} role="img">{ILLUSTRATIONS[definition.id] ?? "🃏"}</div>
      {cures.length > 0 && <div className="card-cures">{cures.map(({ effect, stacks }) => <span key={effect} className={`status-badge status-${effect}`} role="img" aria-label={t.cardCures.tooltip(t.statusEffects[effect].name, stacks)} title={t.cardCures.tooltip(t.statusEffects[effect].name, stacks)}>{STATUS_ICONS[effect]}{stacks === null ? "" : `×${stacks === "all" ? t.cardCures.allShort : stacks}`}</span>)}</div>}
      <p className="card-description">{definition.description}</p>
      <div className="card-footer"><span className={`card-type ${definition.kind}`}>{getTypeLabel(definition)}{card.singleUse && ` · ${t.cardKinds.oneUse}`}{definition.kind === "skill" && definition.oncePerCombat && ` · ${t.cardKinds.oncePerCombat}`}</span>{(note ?? ownerName) && <small>{note ?? ownerName}</small>}</div>
    </>
  );
}
