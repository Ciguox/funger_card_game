import { fireEvent, render, screen, within } from "@testing-library/react";
import { BESTIARY_ENEMY_IDS } from "../game/content/enemies";
import { describe, expect, it } from "vitest";
import { getBestiary } from "../persistence/bestiary";
import { getCollectedCards } from "../persistence/collection";
import { updateSettings } from "../persistence/settings";
import { App } from "./App";

function startRun() {
  render(<App />);
  fireEvent.click(screen.getByRole("button", { name: "Comenzar expedición" }));
}

describe("App", () => {
  it("del título a la exploración, sin herramientas de depuración por defecto", () => {
    startRun();
    expect(screen.getByRole("heading", { level: 1, name: "Elige por dónde empezar." })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Depuración/ })).toBeNull();
  });

  it("en modo desarrollador, el panel lleva a la sala del jefe: el Coloso entre dos pilares", () => {
    updateSettings({ devMode: true });
    startRun();
    fireEvent.click(screen.getByRole("button", { name: /Depuración/ }));
    fireEvent.click(screen.getByRole("button", { name: "Sala del jefe" }));
    expect(screen.getByRole("heading", { level: 1, name: "El Coloso" })).toBeTruthy();
    expect(screen.getAllByText("Pilar de contención")).toHaveLength(2);
    // En su sala el jefe no «irrumpe».
    expect(screen.getByText(/El Coloso custodia el Núcleo/)).toBeTruthy();
  });

  it("un escenario por URL empieza la partida sin pasar por el título; ganar al jefe lleva a la puntuación y reiniciar, al título", async () => {
    updateSettings({ devMode: true, animationSpeed: "off" });
    window.history.replaceState(null, "", "/?scenario=boss&seed=1729");
    render(<App />);
    // Al empezar el combate, el jefe queda encontrado (sin derrotar) y las cartas del grupo, descubiertas.
    expect(getBestiary()).toEqual({ pursuer_boss: 0 });
    expect(getCollectedCards()).toContain("short_sword");
    fireEvent.click(screen.getByRole("button", { name: /Ganar combate/ }));
    const result = screen.getByRole("dialog");
    expect(within(result).getByRole("heading", { name: "Victoria" })).toBeTruthy();
    fireEvent.click(within(result).getByRole("button"));
    expect(screen.getByRole("heading", { level: 1, name: "Has derrotado al jefe." })).toBeTruthy();
    expect(screen.getByText(/Semilla: 1729/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Volver al menú principal" }));
    expect(await screen.findByRole("button", { name: "Comenzar expedición" })).toBeTruthy();

    // El jefe derrotado queda desbloqueado en el bestiario, con su contador.
    fireEvent.click(screen.getByRole("button", { name: "Colección" }));
    fireEvent.click(screen.getByRole("tab", { name: "Bestiario" }));
    expect(screen.getByText(`Descubiertos: 1/${BESTIARY_ENEMY_IDS.length}`)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /El Coloso/ }));
    expect(within(screen.getByRole("article", { name: "El Coloso" })).getByText("Derrotado 1 vez")).toBeTruthy();
    // Con el modo desarrollador se ven todas, aunque solo una esté descubierta.
    fireEvent.click(screen.getByRole("button", { name: "Zombi" }));
    expect(within(screen.getByRole("article", { name: "Zombi" })).getByText("Derrotado 0 veces")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Cerrar" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
