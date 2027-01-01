import { act, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { enterDebugRoom } from "../../game/debug/debug";
import type { RunState } from "../../game/model/types";
import { createInitialRun, resolveRoomInteraction } from "../../game/run/run";
import { AltarModal } from "./AltarModal";

function altarRun(bossPursuitRounds = 20): RunState {
  return { ...enterDebugRoom(createInitialRun(7), "prisons_corridor", "altar"), bossPursuitRounds };
}

/** Aplica los sacrificios al estado, como la pantalla de exploración. */
function Altar({ initial, onSacrifice, onClose }: { initial: RunState; onSacrifice: (ids: string[]) => void; onClose: () => void }) {
  const [run, setRun] = useState(initial);
  return <AltarModal run={run} description="" notice={null} onClose={onClose} onSacrifice={(ids) => {
    onSacrifice(ids);
    setRun(ids.reduce((current, cardId) => resolveRoomInteraction(current, { kind: "sacrifice", cardId }).run, run));
  }} />;
}

function renderAltar(initial = altarRun()) {
  const onSacrifice = vi.fn();
  const onClose = vi.fn();
  render(<Altar initial={initial} onSacrifice={onSacrifice} onClose={onClose} />);
  return { onSacrifice, onClose, ids: (definitionId: string) => initial.party[0].deck.filter((card) => card.definitionId === definitionId).map((card) => card.instanceId) };
}

const card = (name: string) => screen.getByRole("button", { name });
const altar = (name: RegExp) => screen.getByRole("button", { name });

describe("AltarModal", () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it("elige cartas y las sacrifica al pulsar el altar, indicando el retraso total", () => {
    const { onSacrifice, ids } = renderAltar();
    fireEvent.click(altar(/Arrastra cartas/));
    expect(onSacrifice).not.toHaveBeenCalled();
    fireEvent.click(card("Espada corta, copia 1 de 3"));
    fireEvent.click(card("Patata, copia 1 de 2"));
    fireEvent.click(altar(/Sacrificar 2 cartas: el jefe se retrasa 80 metros/));
    expect(onSacrifice).toHaveBeenCalledWith(expect.arrayContaining([ids("short_sword")[0], ids("potato")[0]]));
    expect(onSacrifice.mock.calls[0][0]).toHaveLength(2);
    expect(card("Espada corta, copia 1 de 2")).toBeTruthy();
    expect(screen.getByText(/Admite 1 carta más/)).toBeTruthy();
  });

  it("volver a pulsar una carta la quita, y al pasarse del límite la nueva sustituye a la primera", () => {
    renderAltar();
    const names = ["Espada corta, copia 1 de 3", "Espada corta, copia 2 de 3", "Espada corta, copia 3 de 3", "Patata, copia 1 de 2"];
    fireEvent.click(card(names[0]));
    fireEvent.click(card(names[0]));
    expect(card(names[0]).getAttribute("aria-pressed")).toBe("false");
    names.forEach((name) => fireEvent.click(card(name)));
    expect(names.map((name) => card(name).getAttribute("aria-pressed"))).toEqual(["false", "true", "true", "true"]);
  });

  it("no promete más metros de los que lleva el jefe", () => {
    renderAltar(altarRun(4));
    fireEvent.click(card("Espada corta, copia 1 de 3"));
    expect(altar(/el jefe se retrasa 40 metros/)).toBeTruthy();
  });

  it("avisa si el jefe aún no ha avanzado", () => {
    renderAltar(altarRun(0));
    fireEvent.click(card("Espada corta, copia 1 de 3"));
    expect(altar(/no servirá de nada/)).toBeTruthy();
  });

  it("al soltar una carta la sacrifica, e ignora lo que no es una carta", () => {
    const { onSacrifice, ids } = renderAltar();
    const target = altar(/Arrastra cartas/);
    fireEvent.drop(target, { dataTransfer: { getData: () => "otra cosa" } });
    fireEvent.drop(target, { dataTransfer: { getData: () => JSON.stringify(["carta-ajena"]) } });
    expect(onSacrifice).not.toHaveBeenCalled();
    fireEvent.drop(target, { dataTransfer: { getData: () => JSON.stringify([ids("beer")[0]]) } });
    expect(onSacrifice).toHaveBeenCalledWith([ids("beer")[0]]);
  });

  it("se cierra solo cuando arde la última carta que admite, no antes", () => {
    const { onClose } = renderAltar();
    fireEvent.click(card("Espada corta, copia 1 de 3"));
    fireEvent.click(altar(/Sacrificar 1 carta/));
    act(() => { vi.runAllTimers(); });
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(card("Patata, copia 1 de 2"));
    fireEvent.click(card("Patata, copia 2 de 2"));
    fireEvent.click(altar(/Sacrificar 2 cartas/));
    expect(onClose).not.toHaveBeenCalled();
    act(() => { vi.runAllTimers(); });
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
