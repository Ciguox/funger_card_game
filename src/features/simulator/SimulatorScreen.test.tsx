import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { CARD_DEFINITIONS } from "../../game/content/cards";
import { getBestiary, recordDefeats, recordEncounters } from "../../persistence/bestiary";
import { recordCards } from "../../persistence/collection";
import { updateSettings } from "../../persistence/settings";
import { SimulatorScreen } from "./SimulatorScreen";

describe("SimulatorScreen", () => {
  it("sin enemigos derrotados no se puede simular", () => {
    render(<SimulatorScreen onClose={() => {}} onBack={() => {}} />);
    expect(screen.getByText(/Aún no has derrotado a ningún enemigo/)).toBeTruthy();
    expect((screen.getByRole("button", { name: "Empezar combate" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("solo ofrece las cartas descubiertas; en modo desarrollador, todas", () => {
    recordCards(["short_sword", "axe"]);
    render(<SimulatorScreen onClose={() => {}} onBack={() => {}} />);
    const getOptions = () => Array.from(screen.getByRole("combobox", { name: "Añadir carta" }).querySelectorAll("option")).map((option) => option.textContent);
    expect(getOptions()).toEqual(["Espada corta", "Hacha"]);
    act(() => updateSettings({ devMode: true }));
    expect(getOptions()).toHaveLength(Object.keys(CARD_DEFINITIONS).length);
  });

  it("solo ofrece los enemigos derrotados, no los que solo se han encontrado", () => {
    recordDefeats(["zombie"]);
    recordEncounters(["guard"]);
    render(<SimulatorScreen onClose={() => {}} onBack={() => {}} />);
    const options = Array.from(screen.getByRole("combobox", { name: "Añadir enemigo" }).querySelectorAll("option")).map((option) => option.textContent);
    expect(options).toEqual(["Zombi"]);
  });

  it("juega el combate elegido y vuelve a la preparación sin contar para el bestiario", () => {
    recordDefeats(["zombie"]);
    updateSettings({ devMode: true });
    render(<SimulatorScreen onClose={() => {}} onBack={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: "Añadir enemigo" }));
    fireEvent.click(screen.getByRole("button", { name: "Añadir integrante" }));
    expect(screen.getAllByRole("article")).toHaveLength(2);
    fireEvent.click(screen.getByRole("button", { name: "Empezar combate" }));
    expect(screen.getByRole("heading", { level: 1, name: "Simulador de combate" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Ganar combate/ }));
    fireEvent.click(screen.getByRole("button", { name: "Volver al simulador" }));
    expect(screen.getByRole("status").textContent).toBe("Último combate: victoria.");
    expect(getBestiary()).toEqual({ zombie: 1 });
  });
});
