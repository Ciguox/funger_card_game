// Simulador de combates del título (docs/interfaz/bestiario-simulador.md): prepara un grupo y unos enemigos a elección.
import { CHARACTER_DEFINITIONS } from "../content/characters";
import { getEnemyDefinition, PURSUER_BOSS_ID } from "../content/enemies";
import { getCardDefinition } from "../content/cards";
import { MAX_ACCESSORIES, MAX_DECK_SIZE, MAX_PARTY_SIZE } from "../content/items";
import { TUNING } from "../content/tuning";
import type { CharacterState, CombatSetupEnemy, ResourceKind } from "../model/types";
import { createStarterCharacter } from "../run/starterCharacter";
import { createCharacterState, getBossRoomEncounter } from "../run/run";
import { t } from "../../i18n";

export const MAX_SIMULATOR_ENEMIES = 3;

export interface SimulatorMember {
  characterId: string;
  name: string;
  resources: Record<ResourceKind, number>;
  deck: string[];
}

/** El personaje inicial y los del catálogo de reclutables, con su mazo inicial. */
export const SIMULATOR_CHARACTERS: Record<string, { name: string; deck: string[] }> = {
  explorer: { name: t.app.explorer, deck: createStarterCharacter().deck.map((card) => card.definitionId) },
  ...Object.fromEntries(Object.values(CHARACTER_DEFINITIONS).map((character) => [character.id, { name: character.name, deck: character.startingDeck }])),
};

export function createSimulatorMember(characterId: string): SimulatorMember {
  const character = SIMULATOR_CHARACTERS[characterId];
  return { characterId, name: character.name, resources: { ...TUNING.party.bars }, deck: [...character.deck] };
}

export function addSimulatorCard(member: SimulatorMember, definitionId: string): SimulatorMember {
  const isWearable = (id: string) => getCardDefinition(id).kind === "accessory";
  // Los accesorios de la lista ocupan sus huecos al empezar el combate, no el mazo.
  if (isWearable(definitionId) && (member.deck.includes(definitionId) || member.deck.filter(isWearable).length >= MAX_ACCESSORIES)) return member;
  return member.deck.length >= MAX_DECK_SIZE ? member : { ...member, deck: [...member.deck, definitionId] };
}

export function buildSimulatorParty(members: readonly SimulatorMember[]): CharacterState[] {
  return members.map((member, index) => createCharacterState(`${member.characterId}-sim-${index}`, member.name, member.deck, {
    // Como al empezar un combate de partida: la vida no empieza en 0.
    ...member.resources,
    health: Math.max(1, member.resources.health),
  }));
}

/** El Coloso lucha siempre en su sala, entre sus dos pilares. */
export function buildSimulatorEnemies(definitionIds: readonly string[]): CombatSetupEnemy[] {
  if (definitionIds.includes(PURSUER_BOSS_ID)) return getBossRoomEncounter();
  return definitionIds.slice(0, MAX_SIMULATOR_ENEMIES).map((definitionId, index) => {
    const definition = getEnemyDefinition(definitionId);
    return { id: `sim-enemy-${index}`, definitionId, name: definition.name, parts: { ...definition.parts } };
  });
}
