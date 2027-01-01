import type { CardInstance, CombatSetupCharacter } from "../model/types";
import { t } from "../../i18n";

function makeCard(ownerId: string, definitionId: string, index: number): CardInstance {
  return { instanceId: `${ownerId}-${definitionId}-${index}`, definitionId, ownerId };
}

/** El personaje con el que empieza la partida, con su mazo inicial. */
export function createStarterCharacter(id = "explorer", name = t.app.explorer): CombatSetupCharacter {
  const deck: CardInstance[] = [];
  for (let index = 0; index < 3; index += 1) deck.push(makeCard(id, "short_sword", index));
  for (let index = 0; index < 3; index += 1) deck.push(makeCard(id, "basic_block", index));
  for (let index = 0; index < 2; index += 1) deck.push(makeCard(id, "beer", index));
  for (let index = 0; index < 2; index += 1) deck.push(makeCard(id, "potato", index));
  return { id, name, deck };
}
