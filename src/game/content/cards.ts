import type { CardDefinition } from "../model/types";

export const CARD_DEFINITIONS: Record<string, CardDefinition> = {
  short_sword: {
    id: "short_sword",
    name: "Espada corta",
    kind: "attack",
    damage: 4,
    hungerCost: 1,
    headBonus: 0,
    consumable: false,
    description: "Inflige 4 de daño y cuesta 1 de hambre.",
  },
  basic_block: {
    id: "basic_block",
    name: "Bloqueo inicial",
    kind: "block",
    defense: { percentage: 0.5 },
    consumable: false,
    description: "Reduce a la mitad el siguiente daño recibido esta ronda.",
  },
  beer: {
    id: "beer",
    name: "Cerveza",
    kind: "restore",
    resource: "sanity",
    amount: 2,
    consumable: true,
    description: "Recupera 2 de cordura.",
  },
  potato: {
    id: "potato",
    name: "Patata",
    kind: "restore",
    resource: "hunger",
    amount: 2,
    consumable: true,
    description: "Recupera 2 de hambre.",
  },
  bandage: {
    id: "bandage",
    name: "Vendas",
    kind: "restore",
    resource: "health",
    amount: 2,
    removeBleed: true,
    consumable: true,
    description: "Recupera 2 de vida y elimina el sangrado.",
  },
  dagger: {
    id: "dagger",
    name: "Daga",
    kind: "attack",
    damage: 5,
    hungerCost: 0,
    headBonus: 10,
    consumable: true,
    description: "Ataque consumible de 5 de daño; +10 al apuntar a la cabeza.",
  },
};

export function getCardDefinition(definitionId: string): CardDefinition {
  const definition = CARD_DEFINITIONS[definitionId];
  if (!definition) throw new Error(`No existe la definición de carta: ${definitionId}`);
  return definition;
}
