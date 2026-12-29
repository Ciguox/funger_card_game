import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { createInitialRun } from "../../game/run/run";
import type { RunState } from "../../game/model/types";
import { InventoryModal } from "./InventoryModal";

function runWithInventory(): RunState {
  return {
    ...createInitialRun(123),
    inventory: [{ instanceId: "stored-potato", definitionId: "potato", ownerId: "inventory" }],
  };
}

describe("InventoryModal", () => {
  it("mueve una pila seleccionada al integrante elegido", () => {
    const run = runWithInventory();
    const onMove = vi.fn();
    render(<InventoryModal run={run} onMove={onMove} onClose={vi.fn()} />);

    fireEvent.click(screen.getByRole("button", { name: "Patata, copia 1 de 1 activa" }));
    const partyRow = screen.getByRole("heading", { name: "Explorador" }).closest("section");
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
    render(<InventoryModal run={run} onMove={onMove} onClose={vi.fn()} />);

    fireEvent.click(screen.getByRole("button", { name: "Patata, copia 1 de 1 activa" }));
    const partyRow = screen.getByRole("heading", { name: "Explorador" }).closest("section");
    expect(partyRow).toBeTruthy();
    fireEvent.click(partyRow!);

    expect(screen.getByRole("status").textContent).toContain("15 cartas");
    expect(onMove).not.toHaveBeenCalled();
  });
});
