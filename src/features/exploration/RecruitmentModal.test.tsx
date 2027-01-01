import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { enterDebugRoom } from "../../game/debug/debug";
import type { PendingRoomInteraction, RunState } from "../../game/model/types";
import { createInitialRun, resolveRoomInteraction } from "../../game/run/run";
import { RecruitmentModal } from "./RecruitmentModal";

type Recruitment = Extract<PendingRoomInteraction, { kind: "recruitment" }>;

const withAlly = () => enterDebugRoom(createInitialRun(7), "prisons_cell", "prisons_prisoner");

function renderModal(run: RunState, message = "") {
  const onAction = vi.fn();
  render(<RecruitmentModal run={run} interaction={run.pendingRoomInteraction as Recruitment} notice={null} message={message} onAction={onAction} onClose={vi.fn()} />);
  return onAction;
}

describe("RecruitmentModal", () => {
  it("presenta al personaje y, al hablar, indica qué carta se entrega", () => {
    const onAction = renderModal(withAlly());
    expect(screen.getByRole("dialog", { name: "Aliado" })).toBeTruthy();
    expect(screen.getByText(/lleva días encerrado/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Hablar" }));
    expect(screen.queryByText(/lleva días encerrado/)).toBeNull();
    const offer = screen.getByRole("button", { name: /Ofrecerle algo.*Entregas:/ });
    fireEvent.click(offer);
    expect(onAction).toHaveBeenCalledWith({ kind: "dialogue", optionIndex: 0 });
  });

  it("sin nada que entregar o sin sitio en el grupo, la opción se desactiva y dice por qué", () => {
    const run = withAlly();
    const empty = { ...run, party: run.party.map((member) => ({ ...member, deck: [] })) };
    renderModal(empty);
    fireEvent.click(screen.getByRole("button", { name: "Hablar" }));
    expect(screen.getByRole("button", { name: /No lleváis nada que le sirva/ }).hasAttribute("disabled")).toBe(true);
  });

  it("con el grupo completo explica que no hay espacio", () => {
    const run = withAlly();
    renderModal({ ...run, party: Array.from({ length: 4 }, (_, index) => ({ ...run.party[0], id: `member-${index}` })) });
    fireEvent.click(screen.getByRole("button", { name: "Hablar" }));
    expect(screen.getByRole("button", { name: /No hay espacio para otro aliado/ }).hasAttribute("disabled")).toBe(true);
  });

  it("a un personaje sin requisitos se le pide que se una, sin apartado de condiciones", () => {
    const run = withAlly();
    renderModal({ ...run, pendingRoomInteraction: { ...(run.pendingRoomInteraction as Recruitment), characterId: "knight" } });
    fireEvent.click(screen.getByRole("button", { name: "Hablar" }));
    expect(screen.getByRole("button", { name: "Pedirle que se una" }).hasAttribute("disabled")).toBe(false);
    expect(screen.queryByText("Para reclutarlo")).toBeNull();
  });

  it("se puede traicionar o abandonar antes de hablar", () => {
    const onAction = renderModal(withAlly());
    fireEvent.click(screen.getByRole("button", { name: /^Traicionar/ }));
    fireEvent.click(screen.getByRole("button", { name: "Abandonar" }));
    expect(onAction.mock.calls).toEqual([[{ kind: "betray" }], [{ kind: "dismiss" }]]);
  });

  it("tras la conversación solo queda el resultado y volver al mapa", () => {
    const betrayed = resolveRoomInteraction(withAlly(), { kind: "betray" });
    renderModal(betrayed.run, betrayed.message);
    expect(screen.getByRole("status").textContent).toBe(betrayed.message);
    expect(screen.getByRole("button", { name: "Volver al mapa" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Hablar|Traicionar/ })).toBeNull();
  });
});
