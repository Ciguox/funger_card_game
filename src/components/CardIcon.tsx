const CARD_ICONS: Record<string, string> = {
  short_sword: "🗡️", basic_block: "🛡️", long_sword: "⚔️", shield: "🔰", beer: "🍺", wine: "🍷", whisky: "🥃",
  potato: "🥔", meat: "🥩", stew: "🍲", bandage: "🩹", dagger: "🔪", antidote: "🧪", green_herb: "🌿", water: "💧",
  spear: "🔱", iron_mace: "🔨", short_bow: "🏹", scimitar: "🌙", butcher_knife: "🥓", morning_star: "🌟", bone_shears: "✂️", axe: "🪓", shark_teeth: "🦈",
  ritual_spear: "🪄", war_scythe: "🌾", claymore: "🏴", eastern_sword: "🎴", blue_sin: "🔷", skeletal_arm: "🦴", crude_sword: "⚒️", sergal_spear: "🦊", miasma: "🌫️",
  unarmed_attack: "👊", fire_bolt: "🔥", dark_orb: "🔮", inflict_wounds: "🩻", summon_elemental: "🗿", necromancy: "💀", pheromones: "🌸", loving_whispers: "💗", healing_whispers: "💞", call_swarm: "🦟", call_crows: "🪶", call_plague: "🐀",
  cloth_tunic: "👕", cloth_wraps: "🧣", leather_armor: "🦺", steel_armor: "🥋", trench_coat: "🧥", iron_shield: "🪨", leather_helmet: "🧢", mail_hood: "⛓️", steel_helmet: "🪖", soul_eater_necklace: "📿",
  glasses: "👓", bracers: "🦾", greaves: "🦿", still_blood_ring: "💍", thorn_ring: "🌹", wrath_ring: "♦️", mage_stone: "🌠", strange_doll: "🧸", special_memory: "🪆", observer_talisman: "🧿", stone_crown: "👑", penance_armor: "🔒",
  defensive_stance: "🧱", quick_attack: "💨", counterattack: "🤺", low_kick: "🦵", devour: "🍖", war_cry: "📣", marksmanship: "🎯", steal: "🧤", on_guard: "⚜️", sprint: "👟",
};

/** Color de la gema de cada alma. */
const SOUL_COLORS: Record<string, string> = { salmonsnake_soul: "#4cc3c9", crowmauler_soul: "#c9433f", shakespeare_soul: "#dca847", black_witch_soul: "#9a5bd6" };

/** El dibujo de una carta: su emoji o, si es un alma, una gema de su color. */
export function CardIcon({ definitionId }: { definitionId: string }) {
  const color = SOUL_COLORS[definitionId];
  if (!color) return CARD_ICONS[definitionId] ?? "🃏";
  return (
    <svg className="soul-gem" viewBox="0 0 24 24" style={{ color }} aria-hidden="true">
      <path d="M7 3h10l5 6-10 13L2 9z" fill="currentColor" />
      <path d="M7 3 2 9h6zM12 22 8 9H2z" fill="#000" opacity=".25" />
      <path d="M7 3h10l-1 6H8z" fill="#fff" opacity=".35" />
      <path d="M17 3l5 6h-6z" fill="#fff" opacity=".15" />
      <path d="M12 22 16 9h6z" fill="#000" opacity=".4" />
    </svg>
  );
}
