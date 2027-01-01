import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { enterDebugRoom, markDebugUsed } from "../../game/debug/debug";
import { abandonRun, createInitialRun, finishRoomCombat } from "../../game/run/run";
import { summarizeRun } from "../../game/run/summary";
import { getResults, recordResult } from "../../persistence/results";
import { HistoryScreen } from "./HistoryScreen";

function lostToZombies() {
  const run = enterDebugRoom(createInitialRun(7), "prisons_corridor", "prisons_zombies");
  return finishRoomCombat(run, "defeat", run.party.map((member) => ({ ...member, alive: false })), run.seed, 3, false, ["zombie"]);
}

describe("HistoryScreen", () => {
  afterEach(() => { vi.restoreAllMocks(); });

  it("sin partidas lo dice y no ofrece exportar", () => {
    render(<HistoryScreen onClose={vi.fn()} />);
    expect(screen.getByText("Aún no has terminado ninguna expedición.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Exportar JSON" })).toBeNull();
  });

  it("muestra la partida elegida con su causa, su duración y su ruta", () => {
    recordResult(summarizeRun(lostToZombies()), 125_000);
    recordResult(summarizeRun(abandonRun(createInitialRun(8))), 0);
    render(<HistoryScreen onClose={vi.fn()} />);
    expect(screen.getByRole("heading", { name: "Expedición abandonada" })).toBeTruthy();
    fireEvent.click(within(screen.getByRole("navigation", { name: "Historial" })).getAllByRole("button")[1]);
    const details = screen.getByRole("article");
    expect(within(details).getByRole("heading", { name: "Muerte en combate contra Zombi" })).toBeTruthy();
    expect(details.textContent).toContain("2 min 5 s");
    expect(within(details).getByRole("img", { name: "Pasillo · Zombis" })).toBeTruthy();
  });

  it("las partidas de depuración se marcan y no cuentan en el resumen", () => {
    recordResult(summarizeRun(abandonRun(createInitialRun(7))), 0);
    recordResult(summarizeRun(markDebugUsed({ ...createInitialRun(8), status: "victory" })), 0);
    render(<HistoryScreen onClose={vi.fn()} />);
    expect(screen.getByText("Expediciones: 1 · Victorias: 0 · Mejor puntuación: 0")).toBeTruthy();
    expect(screen.getByText(/Con herramientas de depuración/)).toBeTruthy();
  });

  it("exporta todas las partidas en JSON", async () => {
    recordResult(summarizeRun(lostToZombies()), 1000);
    let exported: Blob | null = null;
    // jsdom no implementa las URL de objetos ni la descarga.
    Object.assign(URL, { createObjectURL: (blob: Blob) => { exported = blob; return "blob:test"; }, revokeObjectURL: () => {} });
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    render(<HistoryScreen onClose={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Exportar JSON" }));
    expect(click).toHaveBeenCalledTimes(1);
    const text = await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.readAsText(exported!);
    });
    expect(JSON.parse(text)).toEqual(getResults());
  });
});
