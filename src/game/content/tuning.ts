import type { Difficulty } from "../model/types";

/**
 * Valores ajustables que no pertenecen a la ficha de una carta, un enemigo o una sala. Las reglas los leen al usarlos, no al
 * cargar el módulo, para que el simulador de balance pueda variarlos sin tocar el código (docs/tecnico/herramientas.md).
 * Al cambiar alguno, sube CONTENT_VERSION.
 */
export const TUNING = {
  boss: {
    /** Pasos del contador de la partida tras los que irrumpe el jefe (docs/diseno/jefe.md). Provisional. */
    pursuitLimits: { easy: 60, medium: 50, hard: 40 } satisfies Record<Difficulty, number>,
    /** Pasos que avanza el jefe al entrar en una sala y al elegir una opción de un evento. Cada ronda de combate cuenta uno. */
    stepsPerRoom: 1,
    stepsPerChoice: 1,
  },
  enemies: {
    /** La vida de cada parte se multiplica según la dificultad y se redondea hacia arriba (docs/diseno/combate.md). */
    healthMultipliers: { easy: 0.8, medium: 1, hard: 1.2 } satisfies Record<Difficulty, number>,
  },
  /** Pasos que retrasa al jefe cada ofrenda (un consumible, o todas las copias de un equipo) y ofrendas que admite un altar. Provisional. */
  altar: { maxOfferings: 3, cardDelay: 3, equipmentDelay: 6 },
  /** Traicionar a un personaje reclutable: pasos que se retrasa el jefe y cordura que pierde cada integrante. Provisional. */
  betrayal: { delay: 10, sanityCost: 1 },
  /** Cordura que paga un integrante en un círculo ritual. Provisional. */
  ritual: { sanityCost: 3 },
  /** Cordura que pierde quien aprende la habilidad de un Tomo olvidado. Provisional. */
  tome: { sanityCost: 1 },
  recruitment: {
    /** Aumento de peso por cada encuentro anterior sin reclutarlo. Provisional. */
    encounterWeightBonus: 1,
  },
  party: {
    /** Máximo inicial de las barras de vida, hambre y cordura (docs/diseno/supervivencia.md). */
    bars: { health: 15, hunger: 15, sanity: 15 },
    /** Desgaste cada tantas salas: todo el grupo pierde `amount` de hambre o de cordura, según una tirada. */
    decay: { everyRooms: 1, amount: 1, hungerChance: 0.5 },
  },
  deck: {
    /**
     * Activar y desactivar copias de equipo a mano desde el inventario. Desactivado por ahora: las copias solo quedan
     * desactivadas si no caben, y se activan solas en cuanto hay sitio (docs/diseno/cartas-y-equipo.md).
     */
    toggleCopies: false,
  },
  combat: {
    /** Cartas que roba cada personaje al empezar la fase del jugador. */
    handSize: 3,
    /** Lo que suma Puntería a la tirada de la cabeza con cualquier arma. Provisional. */
    aimBonus: 7,
    /** Una invocación solo añade enemigos mientras haya menos de estos en pie. */
    maxStandingEnemies: 3,
  },
  /** Efectos de estado (docs/diseno/efectos-de-estado.md). El veneno y la gangrena, por ronda. */
  status: { poisonDamage: 2, gangreneDamage: 1, burnMinDamage: 1, burnMaxDamage: 3 },
  dungeon: {
    minLayers: 4,
    maxLayers: 6,
    maxRoomsPerLayer: 4,
    /** El máximo de enemigos por combate crece uno por piso hasta este límite. */
    maxEnemies: 3,
    /** Pisos a partir de los que la comida de cada evento deja de crecer. */
    maxFoodFloorMultiplier: 3,
  },
};
