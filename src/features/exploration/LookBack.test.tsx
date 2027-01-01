import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LookBack } from "./LookBack";

const BOSS = "pursuer_boss";
const LIMBS = ["shock_tentacle", "burning_tentacle", "crushing_tentacle", "constricting_tentacle"];
const button = () => screen.getByRole("button", { name: "Mirar atrás" });
const view = () => screen.queryByRole("dialog", { name: "Mirar atrás" });
const wait = (ms: number) => act(() => { vi.advanceTimersByTime(ms); });
const tremor = () => document.querySelector(".look-back-bar")!.className.replace("look-back-bar", "").trim();

describe("LookBack", () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it.each([
    [0, "Algo te mira desde el fondo."],
    [12, "Algo te mira desde el fondo."],
    [13, "Hay una forma detrás de esos ojos."],
    [25, "Ya puedes oír cómo arrastra las patas."],
    [38, "Está a unos pasos."],
    [48, "Está a unos pasos."],
    [49, "Está justo detrás de ti."],
    [50, "Está justo detrás de ti."],
  ])("con %i de 50 pasos describe lo cerca que está, sin dar la distancia", (steps, text) => {
    render(<LookBack bossId={BOSS} steps={steps} limit={50} />);
    fireEvent.click(button());
    expect(screen.getByText(text)).toBeTruthy();
    expect(view()!.textContent).not.toMatch(/\d/);
  });

  it("el jefe se ve más grande con cada paso, en proporción al límite de la dificultad", () => {
    const size = (steps: number, limit: number) => {
      const { unmount } = render(<LookBack bossId={BOSS} steps={steps} limit={limit} />);
      fireEvent.click(button());
      const value = Number(document.querySelector<HTMLElement>(".look-back-scene")!.style.getPropertyValue("--size"));
      unmount();
      return value;
    };
    expect(size(21, 50)).toBeGreaterThan(size(20, 50));
    expect(size(20, 40)).toBeCloseTo(size(30, 60));
  });

  it("se vuelve con el botón, pulsando en cualquier sitio o con Esc, y el foco regresa al botón", () => {
    render(<LookBack bossId={BOSS} steps={10} limit={50} />);
    const ways = [
      () => fireEvent.click(screen.getByRole("button", { name: "Volver la vista" })),
      () => fireEvent.click(view()!),
      () => fireEvent.keyDown(window, { key: "Escape" }),
    ];
    for (const goBack of ways) {
      fireEvent.click(button());
      expect(document.documentElement.dataset.lookBack).toBe("open");
      goBack();
      expect(document.documentElement.dataset.lookBack).toBe("leaving");
      wait(500);
      expect(view()).toBeNull();
      expect(document.documentElement.dataset.lookBack).toBeUndefined();
      expect(document.activeElement).toBe(button());
    }
  });

  it("avisa a partir del 75 % del recorrido", () => {
    const { rerender } = render(<LookBack bossId={BOSS} steps={37} limit={50} />);
    expect(button().className).not.toContain("danger");
    rerender(<LookBack bossId={BOSS} steps={38} limit={50} />);
    expect(button().className).toContain("danger");
  });

  it("tiembla solo cuando el jefe cambia de tramo, al acercarse o al alejarse", () => {
    const { rerender } = render(<LookBack bossId={BOSS} steps={10} limit={50} />);
    const moveTo = (steps: number) => {
      const before = tremor();
      rerender(<LookBack bossId={BOSS} steps={steps} limit={50} />);
      return tremor() !== before;
    };
    expect(tremor()).toBe("");
    // 50 pasos: los tramos empiezan en 13, 25, 38 y 49.
    expect([11, 12, 13, 14, 24, 25, 37, 38, 48, 49, 50].filter(moveTo)).toEqual([13, 25, 38, 49]);
    expect([45, 40, 30, 26].filter(moveTo)).toEqual([45, 30]);
  });

  it("si una ventana lo tapa, tiembla al cerrarla, salvo que el jefe haya vuelto a su tramo", () => {
    const { rerender } = render(<LookBack bossId={BOSS} steps={12} limit={50} />);
    rerender(<LookBack bossId={BOSS} steps={13} limit={50} covered />);
    expect(tremor()).toBe("");
    rerender(<LookBack bossId={BOSS} steps={10} limit={50} covered />);
    rerender(<LookBack bossId={BOSS} steps={10} limit={50} />);
    expect(tremor()).toBe("");
    rerender(<LookBack bossId={BOSS} steps={13} limit={50} covered />);
    rerender(<LookBack bossId={BOSS} steps={13} limit={50} />);
    expect(tremor()).not.toBe("");
  });

  it("al empezar un combate tiembla si entrar en la sala ha cambiado de tramo", () => {
    const { unmount } = render(<LookBack bossId={BOSS} steps={12} previousSteps={11} limit={50} />);
    expect(tremor()).toBe("");
    unmount();
    render(<LookBack bossId={BOSS} steps={13} previousSteps={12} limit={50} />);
    expect(tremor()).not.toBe("");
  });

  it("con el jefe delante, sus tentáculos cierran el paso y la vista vuelve sola", () => {
    render(<LookBack bossId="" steps={50} limit={50} blockers={LIMBS} />);
    expect(button().className).not.toContain("danger");
    fireEvent.click(button());
    expect(view()).toBeNull();
    expect(screen.getByRole("status").textContent).toBe("Sus tentáculos te cierran el paso.");
    expect(document.querySelectorAll(".blocking-limb")).toHaveLength(4);
    wait(1600);
    expect(screen.queryByRole("status")).toBeNull();
    expect(document.documentElement.dataset.lookBack).toBeUndefined();
  });
});
