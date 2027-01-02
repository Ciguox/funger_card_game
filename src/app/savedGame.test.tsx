import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { enterDebugRoom } from "../game/debug/debug";
import type { EventId, RoomType } from "../game/model/types";
import { createInitialRun } from "../game/run/run";
import { recordDefeats, getBestiary } from "../persistence/bestiary";
import { getResults } from "../persistence/results";
import { getSavedRun, reloadSavedRun, saveRun } from "../persistence/savedRun";
import { updateSettings } from "../persistence/settings";
import { App } from "./App";

const click = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));
const pressEscape = () => fireEvent.keyDown(window, { key: "Escape" });

/** Deja una partida guardada en esa sala y abre el juego. */
function openSavedIn(type: RoomType, event: EventId) {
  saveRun(enterDebugRoom(createInitialRun(7), type, event), 0);
  render(<App />);
}

describe("partida guardada y ajustes durante la partida", () => {
  beforeEach(() => updateSettings({ animationSpeed: "off" }));

  it("sin partida guardada no ofrece continuar; guardar y salir la deja lista", () => {
    render(<App />);
    expect(screen.queryByRole("button", { name: /Continuar/ })).toBeNull();
    click("Comenzar expedición");
    const saved = getSavedRun();
    expect(saved).not.toBeNull();
    pressEscape();
    click("Guardar y salir");
    expect(getSavedRun()).toMatchObject({ run: (saved as { run: unknown }).run });
    click(/Continuar.*Piso 1 · Prisiones · Media/);
    expect(screen.getByRole("heading", { level: 1, name: "Elige por dónde empezar." })).toBeTruthy();
    expect(getResults()).toEqual([]);
  });

  it("continúa en el evento abierto, que no se cierra con Esc: se abren los ajustes encima", () => {
    openSavedIn("prisons_corridor", "altar");
    click(/Continuar/);
    expect(screen.getByRole("dialog", { name: "Altar" })).toBeTruthy();
    pressEscape();
    expect(screen.getByRole("dialog", { name: "Ajustes" })).toBeTruthy();
    expect(screen.queryByText("Semilla de la partida")).toBeNull();
    pressEscape();
    expect(screen.queryByRole("dialog", { name: "Ajustes" })).toBeNull();
    expect(screen.getByRole("dialog", { name: "Altar" })).toBeTruthy();
  });

  it.each([
    ["prisons_pantry", "prisons_pantry", "Recoger"],
    ["prisons_cell", "prisons_doll", "Muñeca extraña"],
    ["prisons_corridor", "whispers", "Ladrón"],
    ["prisons_corridor", "forgotten_tome", "Ladrón"],
    ["prisons_corridor", "ritual_circle", "×"],
  ] as const)("en %s, el evento %s se resuelve desde su ventana", (type, event, option) => {
    openSavedIn(type, event);
    click(/Continuar/);
    const dialog = within(screen.getByRole("dialog"));
    fireEvent.click(dialog.getAllByRole("button").find((button) => button.textContent?.includes(option) && button.getAttribute("aria-label") !== "Cerrar")!);
    expect(getSavedRun()).toMatchObject({ run: { pendingRoomInteraction: null, bossPursuitRounds: 1 } });
  });

  it("al alcanzarte el jefe explorando, el combate empieza en esa sala y se puede continuar", () => {
    saveRun({ ...enterDebugRoom(createInitialRun(7), "prisons_corridor", "altar"), bossPursuitRounds: 50 }, 0);
    render(<App />);
    click(/Continuar/);
    click("Dejar el altar");
    expect(screen.getByRole("dialog", { name: "El Coloso te ha alcanzado" })).toBeTruthy();
    expect(getSavedRun()).toMatchObject({ run: { status: "boss_ambush" } });
    click("Hacerle frente");
    expect(screen.getByRole("heading", { level: 1, name: "El Coloso" })).toBeTruthy();
    expect(screen.queryByText("Pilar de contención")).toBeNull();
    click("Ajustes");
    click("Guardar y salir");
    click(/Continuar/);
    expect(screen.getByRole("dialog", { name: "El Coloso te ha alcanzado" })).toBeTruthy();
  });

  it("explorando no se lee la distancia del jefe", () => {
    openSavedIn("prisons_corridor", "altar");
    click(/Continuar/);
    expect(screen.getByRole("dialog", { name: "Altar" }).textContent).not.toMatch(/se acerca|\d+ pasos/);
    click("Dejar el altar");
    expect(screen.getByRole("button", { name: "Mirar atrás" })).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/\d+ (pasos|metros)/);
  });

  it("continúa un combate desde el principio y avisa antes de salir de él", () => {
    openSavedIn("prisons_corridor", "prisons_zombies");
    click(/Continuar/);
    expect(screen.getByText("Ronda 01")).toBeTruthy();
    const hand = () => document.querySelector(".hand-card-lane")?.textContent;
    const firstHand = hand();
    click("Terminar fase");
    click("Ajustes");
    expect(screen.getByText(/el combate empezará de nuevo/)).toBeTruthy();
    click("Guardar y salir");
    click(/Continuar/);
    expect(screen.getByText("Ronda 01")).toBeTruthy();
    expect(hand()).toBe(firstHand);
  });

  it("el inventario se cierra con Esc sin abrir los ajustes", () => {
    render(<App />);
    click("Comenzar expedición");
    click("Inventario");
    pressEscape();
    expect(screen.queryByRole("dialog")).toBeNull();
    pressEscape();
    expect(screen.getByRole("dialog", { name: "Ajustes" })).toBeTruthy();
  });

  it("abandonar pide confirmación, muestra la puntuación, borra la partida y la registra una sola vez", async () => {
    openSavedIn("prisons_corridor", "prisons_zombies");
    click(/Continuar/);
    pressEscape();
    click("Abandonar");
    click("Seguir jugando");
    expect(getResults()).toEqual([]);
    click("Abandonar");
    click("Sí, abandonar");
    expect(screen.getByRole("heading", { name: "Puntuación" })).toBeTruthy();
    expect(screen.getByText("Expedición abandonada")).toBeTruthy();
    expect(getSavedRun()).toBeNull();
    // Terminada la partida, los ajustes ya no ofrecen abandonar ni salir.
    pressEscape();
    expect(screen.queryByRole("button", { name: /Abandonar|Guardar y salir/ })).toBeNull();
    pressEscape();
    click("Volver al menú principal");
    expect(await screen.findByRole("button", { name: "Comenzar expedición" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Continuar/ })).toBeNull();
    expect(getResults()).toHaveLength(1);
    expect(getResults()[0]).toMatchObject({ defeat: { cause: "abandoned" }, debugUsed: false });
  });

  it("empezar otra expedición con una guardada pide confirmación", () => {
    openSavedIn("prisons_corridor", "altar");
    const before = getSavedRun();
    click("Comenzar expedición");
    click("Cancelar");
    expect(getSavedRun()).toBe(before);
    click("Comenzar expedición");
    click("Empezar de nuevo");
    expect(screen.getByRole("heading", { level: 1, name: "Elige por dónde empezar." })).toBeTruthy();
    expect(getSavedRun()).toMatchObject({ run: { currentRoomId: null } });
  });

  it("avisa si la partida guardada no se puede leer", () => {
    localStorage.setItem("funger.run", JSON.stringify({ version: 99 }));
    reloadSavedRun();
    render(<App />);
    expect(screen.getByText(/es de otra versión del juego/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Continuar/ })).toBeNull();
  });

  it("una partida por URL no sustituye a la guardada ni se registra", () => {
    updateSettings({ devMode: true });
    window.history.replaceState(null, "", "/?seed=5");
    openSavedIn("prisons_corridor", "altar");
    const before = getSavedRun();
    pressEscape();
    expect(screen.queryByRole("button", { name: "Guardar y salir" })).toBeNull();
    click("Abandonar");
    click("Sí, abandonar");
    expect(getSavedRun()).toBe(before);
    expect(getResults()).toEqual([]);
  });

  it("usar el panel de depuración marca el resultado", () => {
    updateSettings({ devMode: true });
    render(<App />);
    click("Comenzar expedición");
    click(/Depuración/);
    click("−100");
    pressEscape();
    click("Abandonar");
    click("Sí, abandonar");
    expect(getResults()[0]).toMatchObject({ debugUsed: true, bossRounds: 10 });
  });

  it("borrar todo el progreso pide confirmación y solo está en el título", () => {
    recordDefeats(["zombie"]);
    openSavedIn("prisons_corridor", "altar");
    pressEscape();
    click("Borrar todo el progreso");
    click("Cancelar");
    expect(getBestiary()).toEqual({ zombie: 1 });
    click("Borrar todo el progreso");
    click("Sí, borrar todo");
    expect(screen.getByText("Progreso borrado.")).toBeTruthy();
    expect(getBestiary()).toEqual({});
    expect(screen.queryByRole("button", { name: /Continuar/ })).toBeNull();
    pressEscape();
    click("Comenzar expedición");
    pressEscape();
    expect(screen.queryByRole("button", { name: "Borrar todo el progreso" })).toBeNull();
  });
});
