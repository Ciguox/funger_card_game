import { t } from "../../i18n";
import type { CharacterDefinition } from "../model/types";

/** Requisito por defecto: un consumible de hambre o cordura de 1/2/3 puntos según el piso (diseno/mazmorra.md). */
export const DEFAULT_RECRUIT_REQUIREMENTS = [{ kind: "giveRestore" }] as const satisfies CharacterDefinition["requirements"];

/** Aumento de peso por cada encuentro anterior sin reclutarlo. Provisional. */
export const ENCOUNTER_WEIGHT_BONUS = 1;

/** Traicionar a un personaje reclutable para que el jefe lo devore: rondas que se retrasa el jefe y cordura que pierde cada integrante. Provisional. */
export const BETRAYAL_DELAY = 10;
export const BETRAYAL_SANITY_COST = 1;

const ally = t.characters.ally;

/** Catálogo de personajes reclutables. Cómo añadir uno: docs/tecnico/arquitectura.md. */
export const CHARACTER_DEFINITIONS: Record<string, CharacterDefinition> = {
  // Provisional: el aliado genérico del MVP, copia del personaje inicial sin consumibles, hasta definir el catálogo (diseno/personajes.md).
  ally: {
    id: "ally",
    name: ally.name,
    story: ally.story,
    dialogue: {
      start: {
        text: ally.dialogue.start,
        options: [
          { text: ally.dialogue.offer, recruit: true },
          { text: ally.dialogue.ask, next: "story" },
          { text: ally.dialogue.leave },
        ],
      },
      story: {
        text: ally.dialogue.story,
        options: [
          { text: ally.dialogue.offer, recruit: true },
          { text: ally.dialogue.leave },
        ],
      },
    },
    recruitedText: ally.recruited,
    rejectedText: ally.rejected,
    startingDeck: ["short_sword", "short_sword", "short_sword", "basic_block", "basic_block", "basic_block"],
    weight: 1,
    repeatable: true,
  },
  // Provisionales hasta definir su historia, diálogo, mazo y requisitos (diseno/personajes.md). Solo salen en sus regiones.
  hunter: simpleCharacter("hunter"),
  // Se une sin pedir nada después de defenderlo en las Minas.
  knight: simpleCharacter("knight", []),
  doctor: simpleCharacter("doctor"),
  // Personaje no jugable: no estará entre los iniciales seleccionables.
  hero: simpleCharacter("hero"),
};

/** Personaje con un diálogo de una sola línea: ofrecerle algo a cambio de unirse, o marcharse. */
function simpleCharacter(id: keyof typeof t.characters.simple, requirements?: CharacterDefinition["requirements"]): CharacterDefinition {
  const texts = t.characters.simple[id];
  const { offer, invite, leave } = t.characters.ally.dialogue;
  return {
    id,
    name: texts.name,
    story: texts.story,
    dialogue: { start: { text: texts.start, options: [{ text: requirements?.length === 0 ? invite : offer, recruit: true }, { text: leave }] } },
    recruitedText: texts.recruited,
    rejectedText: texts.rejected,
    startingDeck: ["short_sword", "short_sword", "short_sword", "basic_block", "basic_block", "basic_block"],
    requirements,
    weight: 1,
  };
}

export function getCharacterDefinition(id: string): CharacterDefinition {
  const definition = CHARACTER_DEFINITIONS[id];
  if (!definition) throw new Error(t.errors.missingCharacterDefinition(id));
  return definition;
}
