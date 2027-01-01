import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ConditionId } from "../../game/model/types";
import { createCharacterState, getBossRoomEncounter } from "../../game/run/run";
import { CombatScreen } from "./CombatScreen";

afterEach(() => vi.useRealTimers());

describe("tiradas visibles", () => {
  it("el d20 gira sobre quien ataca a la cabeza mientras la carta va al descarte, y el golpe no se aplica hasta que termina", () => {
    vi.useFakeTimers();
    const { container } = render(
      <CombatScreen
        roomTitle="Sala"
        party={[createCharacterState("hero", "Explorador", ["short_sword", "short_sword", "short_sword", "short_sword", "short_sword"])]}
        enemies={[{ id: "enemy", definitionId: "zombie", name: "Zombi", parts: { head: 1, torso: 6, legs: 3 } }]}
        seed={1729}
        inventoryCount={0}
        onLootToInventory={() => false}
        onFinish={() => {}}
      />,
    );
    const handSize = screen.getAllByRole("button", { name: /Espada corta/ }).length;
    fireEvent.click(screen.getAllByRole("button", { name: /Espada corta/ })[0]);
    fireEvent.click(screen.getByRole("button", { name: /Cabeza/ }));

    const die = container.querySelector(".party-character-card .roll-die");
    expect(die).not.toBeNull();
    expect(screen.getByRole("status", { name: /Acierta|Falla/ })).toBeTruthy();
    expect(container.querySelector(".roll-blocker")).not.toBeNull();
    expect(container.querySelector(".departing-card")).not.toBeNull();
    expect(screen.getAllByRole("button", { name: /Espada corta/ })).toHaveLength(handSize - 1);
    expect(screen.getByText("Descarte").nextElementSibling?.textContent).toBe("0");

    act(() => { vi.advanceTimersByTime(1200); });
    expect(container.querySelector(".roll-die")).toBeNull();
    expect(container.querySelector(".roll-blocker")).toBeNull();
    expect(screen.getAllByRole("button", { name: /Espada corta/ })).toHaveLength(handSize - 1);
    expect(screen.getByText("Descarte").nextElementSibling?.textContent).toBe("1");
  });
});

describe("la sala del Coloso", () => {
  function renderBoss(options: { sanity?: number; conditions?: ConditionId[] } = {}) {
    const hero = createCharacterState("hero", "Explorador", ["short_sword", "short_sword", "short_sword"], { sanity: options.sanity });
    return render(
      <CombatScreen
        roomTitle="Sala"
        party={[{ ...hero, conditions: options.conditions ?? [] }]}
        enemies={getBossRoomEncounter()}
        seed={1729}
        isBossFight
        inventoryCount={0}
        onLootToInventory={() => false}
        onFinish={() => {}}
      />,
    );
  }
  const swords = () => screen.getAllByRole("button", { name: /Espada corta/ });

  it("cada tentáculo se apunta por separado y muestra su ataque o su recarga", () => {
    renderBoss();
    expect(screen.getByRole("img", { name: /^Tentáculo eléctrico\. Descarga/ })).toBeTruthy();
    expect(screen.getByRole("img", { name: "Tentáculo aplastante. Recargando: atacará dentro de 1 turno." })).toBeTruthy();
    fireEvent.click(swords()[0]);
    fireEvent.click(screen.getByRole("button", { name: /Tentáculo ardiente/ }));
    expect(screen.getByText("Explorador usa Espada corta: 4 de daño a Tentáculo ardiente.")).toBeTruthy();
  });

  it("sin cordura solo se duplican los tentáculos, y siguen a la vista mientras queden ataques", () => {
    const { container } = renderBoss({ sanity: 0 });
    const limbs = () => container.querySelectorAll(".enemy-limb").length;
    expect(limbs()).toBe(4);
    for (const left of [2, 1, 0]) {
      fireEvent.click(swords()[0]);
      expect(limbs()).toBe(8);
      expect(container.querySelectorAll(".enemy-panel")).toHaveLength(3);
      fireEvent.click(screen.getByRole("button", { name: /Cuerpo/ }));
      expect(limbs()).toBe(left > 0 ? 8 : 4);
    }
  });

  it("al ocultarse, las copias de detrás se desvanecen antes de retirarse", () => {
    vi.useFakeTimers();
    const { container } = renderBoss({ sanity: 0 });
    fireEvent.click(swords()[0]);
    expect(container.querySelectorAll(".layer-limb.entering")).toHaveLength(4);
    fireEvent.click(screen.getByRole("button", { name: "Cancelar selección" }));
    expect(container.querySelectorAll(".enemy-limb")).toHaveLength(4);
    expect(container.querySelectorAll(".layer-limb.behind.leaving")).toHaveLength(4);
    act(() => { vi.advanceTimersByTime(400); });
    expect(container.querySelectorAll(".layer-limb")).toHaveLength(4);
  });

  it("las cartas de un integrante confuso no se pueden elegir y explican el motivo", () => {
    const { container } = renderBoss({ sanity: 0, conditions: ["confused"] });
    expect(swords()[0].getAttribute("aria-disabled")).toBe("true");
    fireEvent.click(swords()[0]);
    expect(screen.getByText("Explorador no puede usar sus cartas: Confuso.")).toBeTruthy();
    expect(container.querySelectorAll(".enemy-limb")).toHaveLength(4);
    expect(container.querySelector(".aim-target")).toBeNull();
  });
});
