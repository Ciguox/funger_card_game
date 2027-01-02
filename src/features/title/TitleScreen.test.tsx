import { act, fireEvent, render, screen } from "@testing-library/react";
import { CARD_DEFINITIONS } from "../../game/content/cards";
import { BESTIARY_ENEMY_IDS } from "../../game/content/enemies";
import { describe, expect, it, vi } from "vitest";
import { recordDefeats, recordEncounters } from "../../persistence/bestiary";
import { recordCards } from "../../persistence/collection";
import { getSettings, reloadSettings, updateSettings } from "../../persistence/settings";
import { TitleScreen } from "./TitleScreen";

describe("TitleScreen", () => {
  it("recuerda la última dificultad elegida", () => {
    render(<TitleScreen onStart={() => {}} />);
    fireEvent.click(screen.getByRole("radio", { name: /Difícil/ }));
    reloadSettings();
    expect(getSettings().difficulty).toBe("hard");
  });

  it("los ajustes guardan la velocidad de animación y el modo desarrollador", () => {
    render(<TitleScreen onStart={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: "Ajustes" }));
    fireEvent.click(screen.getByRole("radio", { name: "Sin animaciones" }));
    fireEvent.click(screen.getByRole("switch", { name: /Modo desarrollador/ }));
    expect(screen.getByRole("switch", { name: /Modo desarrollador/ }).getAttribute("aria-checked")).toBe("true");
    reloadSettings();
    expect(getSettings()).toMatchObject({ animationSpeed: "off", devMode: true });
  });

  it("la colección y el simulador se abren en modales sobre el título, que sigue montado", () => {
    recordDefeats(["zombie"]);
    render(<TitleScreen onStart={() => {}} />);
    const title = screen.getByRole("heading", { level: 1 });
    fireEvent.click(screen.getByRole("button", { name: "Colección" }));
    fireEvent.click(screen.getByRole("tab", { name: "Bestiario" }));
    expect(screen.getByRole("dialog", { name: "Colección" })).toBeTruthy();
    expect(screen.getAllByRole("button", { name: "???" })).toHaveLength(BESTIARY_ENEMY_IDS.length - 1);
    const backdrop = document.querySelector(".room-modal-backdrop");
    fireEvent.click(screen.getByRole("button", { name: "Simulador" }));
    expect(screen.getByRole("dialog", { name: "Simulador de combate" })).toBeTruthy();
    // El fondo oscuro es el mismo: no vuelve a aparecer con su fundido entre un modal y otro.
    expect(document.querySelector(".room-modal-backdrop")).toBe(backdrop);
    fireEvent.click(screen.getByRole("button", { name: "Volver a la colección" }));
    expect(screen.getByRole("tab", { name: "Bestiario" }).getAttribute("aria-selected")).toBe("true");
    expect(screen.getByRole("dialog", { name: "Colección" })).toBeTruthy();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByRole("heading", { level: 1 })).toBe(title);
  });

  it("en modo desarrollador, el bestiario muestra todas las entradas con su contador", () => {
    updateSettings({ devMode: true });
    recordDefeats(["zombie", "zombie"]);
    render(<TitleScreen onStart={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: "Colección" }));
    fireEvent.click(screen.getByRole("tab", { name: "Bestiario" }));
    expect(screen.queryAllByRole("button", { name: "???" })).toHaveLength(0);
    expect(screen.getByRole("article", { name: "Zombi" }).textContent).toContain("Derrotado 2 veces");
    fireEvent.click(screen.getByRole("button", { name: "Guardia" }));
    expect(screen.getByRole("article", { name: "Guardia" }).textContent).toContain("Derrotado 0 veces");
    expect(screen.getByText(`Descubiertos: 1/${BESTIARY_ENEMY_IDS.length}`)).toBeTruthy();
  });

  it("la carta del bestiario gira entre la ilustración con sus partes y la ficha, y las no descubiertas no se ven", () => {
    recordDefeats(["zombie"]);
    render(<TitleScreen onStart={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: "Colección" }));
    fireEvent.click(screen.getByRole("tab", { name: "Bestiario" }));
    const card = screen.getByRole("button", { name: "Girar la carta de Zombi" });
    expect(screen.getByRole("img", { name: "Ilustración: Zombi" })).toBeTruthy();
    expect(screen.getByRole("article", { name: "Zombi" }).textContent).toContain("Torso6");
    expect(screen.queryByRole("article", { name: "Ficha de Zombi" })).toBeNull();
    fireEvent.click(card);
    expect(card.getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByRole("article", { name: "Ficha de Zombi" }).textContent).toContain("Desgarro");
    expect(screen.queryByRole("article", { name: "Zombi" })).toBeNull();
    fireEvent.keyDown(card, { key: "Enter" });
    expect(card.getAttribute("aria-pressed")).toBe("false");
    // Vuelve a la cara delantera girando en el mismo sentido: las medias vueltas se acumulan.
    expect(card.style.getPropertyValue("--turn")).toBe("-360deg");
    fireEvent.click(screen.getAllByRole("button", { name: "???" })[0]);
    expect(screen.getByRole("article", { name: "???" }).textContent).toContain("Encuéntralo en una expedición");
    expect(screen.queryByRole("button", { name: /Girar la carta/ })).toBeNull();
  });

  it("un enemigo encontrado y no derrotado solo enseña el nombre y la ilustración", () => {
    recordEncounters(["zombie"]);
    render(<TitleScreen onStart={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: "Colección" }));
    fireEvent.click(screen.getByRole("tab", { name: "Bestiario" }));
    expect(screen.getByText(`Descubiertos: 1/${BESTIARY_ENEMY_IDS.length}`)).toBeTruthy();
    expect(screen.getByRole("img", { name: "Ilustración: Zombi" })).toBeTruthy();
    expect(screen.getByRole("article", { name: "Zombi" }).textContent).toBe("ZombiDerrótalo para descubrir el resto.");
    expect(screen.queryByRole("button", { name: /Girar la carta/ })).toBeNull();
  });

  it("la colección enseña las cartas obtenidas y tapa las demás, salvo en modo desarrollador", () => {
    recordCards(["axe"]);
    render(<TitleScreen onStart={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: "Colección" }));
    const total = Object.keys(CARD_DEFINITIONS).length;
    expect(screen.getByText(`Descubiertas: 1/${total}`)).toBeTruthy();
    expect(screen.getByRole("listitem", { name: "Hacha" })).toBeTruthy();
    expect(screen.getAllByRole("listitem", { name: "Carta sin descubrir" })).toHaveLength(total - 1);
    act(() => { updateSettings({ devMode: true }); });
    expect(screen.queryByRole("listitem", { name: "Carta sin descubrir" })).toBeNull();
    expect(screen.getByText(`Descubiertas: 1/${total}`)).toBeTruthy();
  });

  it("los ajustes se abren en un modal que se cierra con Esc o con la X", () => {
    render(<TitleScreen onStart={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: "Ajustes" }));
    expect(screen.getByRole("dialog", { name: "Ajustes" })).toBeTruthy();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Ajustes" }));
    fireEvent.click(screen.getByRole("button", { name: "Cerrar" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("empieza con la semilla escrita, que solo admite cifras, o con una aleatoria si está vacía", () => {
    const onStart = vi.fn();
    render(<TitleScreen onStart={onStart} />);
    fireEvent.click(screen.getByRole("button", { name: "Comenzar expedición" }));
    fireEvent.click(screen.getByRole("button", { name: "Ajustes" }));
    fireEvent.change(screen.getByRole("textbox", { name: /Semilla/ }), { target: { value: "a12b3" } });
    fireEvent.click(screen.getByRole("button", { name: "Comenzar expedición" }));
    expect(onStart.mock.calls).toEqual([["medium", null], ["medium", 123]]);
  });
});
