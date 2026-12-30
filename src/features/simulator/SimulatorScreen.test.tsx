import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { getBestiary, recordDefeats } from "../../persistence/bestiary";
import { updateSettings } from "../../persistence/settings";
import { SimulatorScreen } from "./SimulatorScreen";

describe("SimulatorScreen", () => {
  it("sin enemigos descubiertos no se puede simular", () => {
    render(<SimulatorScreen onClose={() => {}} onBack={() => {}} />);
    expect(screen.getByText(/Aún no has descubierto ningún enemigo/)).toBeTruthy();
    expect((screen.getByRole("button", { name: "Empezar combate" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("solo ofrece los enemigos descubiertos", () => {
    recordDefeats(["zombie"]);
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
