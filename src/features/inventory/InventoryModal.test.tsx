import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TUNING } from "../../game/content/tuning";
import { useState } from "react";
import { createInitialRun, toggleCard } from "../../game/run/run";
import type { RunState } from "../../game/model/types";
import { InventoryModal } from "./InventoryModal";

function runWithInventory(): RunState {
  return {
    ...createInitialRun(123),
    inventory: [{ instanceId: "stored-potato", definitionId: "potato", ownerId: "inventory" }],
  };
}

describe("InventoryModal", () => {
  afterEach(() => { TUNING.deck.toggleCopies = false; });

  it("mueve una pila seleccionada al integrante elegido", () => {
    const run = runWithInventory();
    const onMove = vi.fn();
    render(<InventoryModal run={run} onMove={onMove} onToggle={vi.fn()} onClose={vi.fn()} />);

    fireEvent.click(screen.getByRole("button", { name: "Patata, copia 1 de 1 activa" }));
    const partyRow = screen.getByRole("heading", { name: "Ladrón" }).closest("section");
    expect(partyRow).toBeTruthy();
    fireEvent.click(partyRow!);

    expect(onMove).toHaveBeenCalledWith(["stored-potato"], run.party[0].id);
  });

  it("muestra el error de límite y no solicita un movimiento inválido", () => {
    const base = runWithInventory();
    const run: RunState = {
      ...base,
      party: base.party.map((character) => ({
        ...character,
        deck: [...character.deck, ...Array.from({ length: 5 }, (_, index) => ({
          instanceId: `extra-${index}`,
          definitionId: "potato",
          ownerId: character.id,
        }))],
      })),
    };
    const onMove = vi.fn();
    render(<InventoryModal run={run} onMove={onMove} onToggle={vi.fn()} onClose={vi.fn()} />);

    fireEvent.click(screen.getByRole("button", { name: "Patata, copia 1 de 1 activa" }));
    const partyRow = screen.getByRole("heading", { name: "Ladrón" }).closest("section");
    expect(partyRow).toBeTruthy();
    fireEvent.click(partyRow!);

    expect(screen.getByRole("status").textContent).toContain("15 cartas");
    expect(onMove).not.toHaveBeenCalled();
  });

  it("no ofrece activar ni desactivar copias mientras la opción esté desactivada", () => {
    render(<InventoryModal run={createInitialRun(123)} onMove={vi.fn()} onToggle={vi.fn()} onClose={vi.fn()} />);
    expect(screen.queryByRole("button", { name: /Desactivar una copia/ })).toBeNull();
  });

  it("con la opción activada, desactiva y activa copias de un equipo, que sigue a la vista", () => {
    TUNING.deck.toggleCopies = true;
    function Harness() {
      const [run, setRun] = useState(createInitialRun(123));
      return <InventoryModal run={run} onMove={vi.fn()} onToggle={(characterId, cardId) => setRun((current) => toggleCard(current, characterId, cardId))} onClose={vi.fn()} />;
    }
    render(<Harness />);
    const less = screen.getByRole("button", { name: "Desactivar una copia de Espada corta" });
    fireEvent.click(less);
    expect(screen.getByText("2/3")).toBeTruthy();
    expect(screen.getByText("9/15 cartas")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Espada corta, copia 3 de 3 desactivada" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Activar una copia de Espada corta" }));
    expect(screen.getByText("10/15 cartas")).toBeTruthy();
  });

  it("avisa antes de dar una carta que no se puede quitar", () => {
    const run: RunState = { ...createInitialRun(123), inventory: [{ instanceId: "sprint", definitionId: "sprint", ownerId: "inventory" }] };
    render(<InventoryModal run={run} onMove={vi.fn()} onToggle={vi.fn()} onClose={vi.fn()} />);
    expect(screen.queryByText(/ya no podrá quitársela/)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Sprintar, copia 1 de 1 activa" }));
    expect(screen.getByText(/ya no podrá quitársela/)).toBeTruthy();
  });
});
