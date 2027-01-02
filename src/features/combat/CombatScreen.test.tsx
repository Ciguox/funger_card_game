import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ConditionId } from "../../game/model/types";
import { createCharacterState, getBossEncounter, getBossRoomEncounter } from "../../game/run/run";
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

describe("el jefe alcanza al grupo", () => {
  function renderPursuit(options: { pursuitRounds?: number; ambushed?: boolean } = {}) {
    const { pursuitRounds = 49, ambushed = false } = options;
    return render(
      <CombatScreen
        roomTitle="Sala"
        party={[createCharacterState("hero", "Explorador", ["short_sword", "short_sword", "short_sword"])]}
        enemies={ambushed ? getBossEncounter() : [{ id: "enemy", definitionId: "zombie", name: "Zombi", parts: { head: 1, torso: 6, legs: 3 } }]}
        seed={1729}
        pursuitRounds={pursuitRounds}
        pursuitLimit={50}
        pursuitBoss={getBossEncounter()[0]}
        isBossFight={ambushed}
        ambushed={ambushed}
        inventoryCount={0}
        onLootToInventory={() => false}
        onFinish={() => {}}
      />,
    );
  }
  const intro = () => screen.queryByRole("dialog", { name: "El Coloso te ha alcanzado" });
  const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
  const isDisabled = (name: string) => screen.getByRole<HTMLButtonElement>("button", { name }).disabled;

  it("la distancia no se ve en números, solo mirando atrás, que conserva la carta elegida", () => {
    vi.useFakeTimers();
    const { container } = renderPursuit({ pursuitRounds: 23 });
    expect(container.textContent).not.toMatch(/metros|pasos/);
    fireEvent.click(screen.getAllByRole("button", { name: /Espada corta/ })[0]);
    click("Mirar atrás");
    expect(screen.getByText("Hay una forma detrás de esos ojos.")).toBeTruthy();
    click("Volver la vista");
    act(() => { vi.advanceTimersByTime(500); });
    expect(container.querySelector(".playable-card.selected")).not.toBeNull();
    expect(screen.getByText("Ronda 01")).toBeTruthy();
  });

  it("antes de irrumpir se ve el final de la ronda, y el combate espera a que se le haga frente", () => {
    vi.useFakeTimers();
    renderPursuit();
    click("Terminar fase");
    expect(intro()).toBeNull();
    expect(screen.getByRole("heading", { name: "Zombi" })).toBeTruthy();
    expect(isDisabled("Resolviendo enemigos…")).toBe(true);
    expect(isDisabled("Mirar atrás")).toBe(true);

    act(() => { vi.advanceTimersByTime(1600); });
    expect(intro()!.textContent).toContain("Aplasta a los enemigos y ocupa su lugar.");
    expect(intro()!.querySelectorAll(".blocking-limb")).toHaveLength(4);
    act(() => { vi.advanceTimersByTime(20000); });
    expect(intro()).not.toBeNull();

    click("Hacerle frente");
    act(() => { vi.advanceTimersByTime(500); });
    expect(intro()).toBeNull();
    expect(screen.queryByRole("heading", { name: "Zombi" })).toBeNull();
    expect(screen.getByRole("heading", { name: "El Coloso" })).toBeTruthy();
    expect(screen.getByText("Ronda 02")).toBeTruthy();
    expect(isDisabled("Terminar fase")).toBe(false);
    click("Mirar atrás");
    expect(screen.getByText("Sus tentáculos te cierran el paso.")).toBeTruthy();
  });

  it("fuera de un combate se presenta antes de empezar, sin hablar de pilares", () => {
    vi.useFakeTimers();
    renderPursuit({ ambushed: true, pursuitRounds: 50 });
    expect(intro()!.textContent).toContain("Ya no queda distancia entre vosotros.");
    fireEvent.keyDown(window, { key: "Escape" });
    act(() => { vi.advanceTimersByTime(500); });
    expect(intro()).toBeNull();
    expect(screen.getByText("Ronda 01")).toBeTruthy();
    expect(screen.getByText(/El Coloso te ha alcanzado\. Solo cae/)).toBeTruthy();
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

describe("botín de equipo", () => {
  /** Derrota a un guardia casi muerto cuyo botín sea una pieza de cuatro copias. */
  function dropEquipment(deck: string[], onLootToInventory = vi.fn(() => true), inventoryCount = 0) {
    for (let seed = 1; seed < 400; seed += 1) {
      const view = render(
        <CombatScreen
          roomTitle="Sala"
          party={[createCharacterState("hero", "Explorador", deck)]}
          enemies={[{ id: "enemy", definitionId: "guard", name: "Guardia", parts: { head: 5, torso: 1, legs: 10 } }]}
          seed={seed}
          inventoryCount={inventoryCount}
          onLootToInventory={onLootToInventory}
          onFinish={() => {}}
        />,
      );
      const [sword] = screen.queryAllByRole("button", { name: /Espada corta/ });
      if (sword) {
        fireEvent.click(sword);
        fireEvent.click(screen.getByRole("button", { name: /Torso/ }));
        if (screen.queryByRole("dialog", { name: /Escudo de madera ×4/ })) return onLootToInventory;
      }
      view.unmount();
    }
    throw new Error("ninguna semilla suelta un Escudo");
  }
  const dialog = () => screen.queryByRole("dialog", { name: /dejado caer/ });

  it("se pregunta una sola vez y quien lo recibe se queda con todas las copias", () => {
    dropEquipment(["short_sword"]);
    fireEvent.click(screen.getByRole("button", { name: /^Explorador/ }));
    expect(dialog()).toBeNull();
    expect(screen.getByRole("dialog", { name: "Victoria" })).toBeTruthy();
  });

  it("con el mazo casi lleno se recibe el equipo entero", () => {
    dropEquipment([...Array(3).fill("short_sword"), ...Array(10).fill("potato")]);
    fireEvent.click(screen.getByRole("button", { name: /^Explorador/ }));
    expect(dialog()).toBeNull();
  });

  it("las copias que superan el límite se vuelven a ofrecer, y el inventario las recibe de una vez", () => {
    const store = dropEquipment([...Array(3).fill("short_sword"), "shield", "shield"]);
    fireEvent.click(screen.getByRole("button", { name: /^Explorador/ }));
    expect(screen.getByRole("dialog", { name: /Escudo de madera ×2/ })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /^Inventario/ }));
    expect(store).toHaveBeenCalledTimes(2);
    expect(dialog()).toBeNull();
  });
});

describe("habilidades", () => {
  function renderSkill(cards: string[], definitionId = "guard") {
    return render(
      <CombatScreen
        roomTitle="Sala"
        party={[createCharacterState("hero", "Explorador", cards)]}
        enemies={[{ id: "enemy", definitionId, name: "Guardia", parts: { head: 5, torso: 40, legs: 10 } }]}
        seed={1729}
        inventoryCount={0}
        onLootToInventory={() => false}
        onFinish={() => {}}
      />,
    );
  }
  const discarded = () => screen.getByText("Descarte").nextElementSibling?.textContent;

  it("Robar lleva el botín a la mano sin abrir su ventana", () => {
    const { container } = renderSkill(["steal"]);
    fireEvent.click(screen.getByRole("button", { name: /Robar/ }));
    fireEvent.click(screen.getByRole("button", { name: /Torso/ }));
    expect(screen.getByText(/^Explorador roba .+ a Guardia\.$/)).toBeTruthy();
    expect(container.querySelectorAll(".playable-cards button.playable-card")).toHaveLength(1);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("Patada baja solo deja apuntar a las piernas", () => {
    renderSkill(["low_kick"]);
    fireEvent.click(screen.getByRole("button", { name: /Patada baja/ }));
    expect(screen.queryByRole("button", { name: /Torso/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Piernas/ }));
    expect(screen.getByText("Explorador usa Patada baja: 10 de daño a Guardia (Piernas).")).toBeTruthy();
  });

  it("En guardia envía la mano al descarte y se aparta en Consumidas", () => {
    const { container } = renderSkill(["on_guard", "potato", "potato", "potato", "potato"]);
    fireEvent.click(screen.getByRole("button", { name: /En guardia/ }));
    fireEvent.click(container.querySelector(".party-card.aim-target")!);
    expect(container.querySelectorAll(".departing-card-discard")).toHaveLength(2);
    expect(container.querySelectorAll(".departing-card-consumed")).toHaveLength(1);
    expect(discarded()).toBe("2");
    expect(screen.getByText("Consumidas").nextElementSibling?.textContent).toBe("1");
  });
});
