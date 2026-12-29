import { startCombat } from "../engine/combat";
import { ENEMY_DEFINITIONS } from "../content/enemies";
import type { CardInstance, CombatSetupCharacter } from "../model/types";
import { t } from "../../i18n";

function makeCard(ownerId: string, definitionId: string, index: number): CardInstance {
  return { instanceId: `${ownerId}-${definitionId}-${index}`, definitionId, ownerId };
}

export function createStarterCharacter(id = "explorer", name = t.app.explorer): CombatSetupCharacter {
  const deck: CardInstance[] = [];
  for (let index = 0; index < 3; index += 1) deck.push(makeCard(id, "short_sword", index));
  for (let index = 0; index < 3; index += 1) deck.push(makeCard(id, "basic_block", index));
  for (let index = 0; index < 2; index += 1) deck.push(makeCard(id, "beer", index));
  for (let index = 0; index < 2; index += 1) deck.push(makeCard(id, "potato", index));
  return { id, name, deck };
}

export function createDemoCombat(seed = 20261227) {
  const zombie = ENEMY_DEFINITIONS.zombie;
  const guard = ENEMY_DEFINITIONS.guard;
  return startCombat(
    [createStarterCharacter()],
    [
      { id: "enemy-1", definitionId: zombie.id, name: zombie.name, parts: zombie.parts },
      { id: "enemy-2", definitionId: guard.id, name: guard.name, parts: guard.parts },
    ],
    seed,
  );
}
