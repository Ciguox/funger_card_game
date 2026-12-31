import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createCharacterState } from "../../game/run/run";
import { CombatScreen } from "./CombatScreen";

afterEach(() => vi.useRealTimers());

describe("tiradas visibles", () => {
  it("el d20 gira sobre quien ataca a la cabeza mientras la carta va al descarte, y el golpe no se aplica hasta que termina", () => {
    vi.useFakeTimers();
    const { container } = render(
      <CombatScreen
        roomTitle="Sala"
        roomsVisited={1}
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
