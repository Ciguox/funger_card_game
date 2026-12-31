import type { CombatRoll } from "../game/model/types";
import { t } from "../i18n";

/** Giro del dado o de la moneda y tiempo que el resultado queda a la vista (interfaz/combate.md#tiradas-visibles). */
export const ROLL_SPIN_MS = 600;
export const ROLL_HOLD_MS = 600;

/** Tiradas visibles sobre el integrante o el enemigo que tira: un d20 que gira o una moneda que se lanza. */
export function RollTokens({ rolls }: { rolls: readonly CombatRoll[] }) {
  return (
    <div className="roll-tokens">
      {rolls.map((roll, index) => {
        const caption = roll.kind === "d20" ? t.combat.rolls.d20(roll.value, roll.bonus, roll.success)
          : roll.meaning === "hit" ? t.combat.rolls.hit(roll.heads) : t.combat.rolls.chance(roll.heads);
        const outcome = roll.kind === "d20" ? (roll.success ? "success" : "failure") : roll.meaning === "hit" ? (roll.heads ? "success" : "failure") : "neutral";
        return (
          <div key={index} className={`roll-token ${outcome}`} role="status" aria-label={caption}>
            {roll.kind === "d20"
              ? <div className="roll-die" aria-hidden="true"><span>{roll.value}</span></div>
              : (
                <div className={`roll-coin ${roll.heads ? "heads" : "tails"}`} aria-hidden="true">
                  <span className="roll-coin-face">☀</span>
                  <span className="roll-coin-face back">☾</span>
                </div>
              )}
            <small aria-hidden="true">{caption}</small>
          </div>
        );
      })}
    </div>
  );
}
