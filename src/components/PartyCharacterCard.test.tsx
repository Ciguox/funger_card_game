import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { CharacterState } from "../game/model/types";
import { PartyCharacterCard } from "./PartyCharacterCard";

const character: CharacterState = {
  id: "hero",
  name: "Explorador",
  alive: true,
  health: { current: 5, max: 10 },
  hunger: { current: 10, max: 10 },
  sanity: { current: 7, max: 10 },
  deck: [],
  drawPile: [],
  discardPile: [],
  defense: { armor: 0, charges: 0, percentage: 0 },
  bleed: 2,
  conditions: [],
  gangreneLoss: 0,
  nextHandReduction: 0,
  sanityZeroRooms: 0,
  deathCause: null,
};

describe("PartyCharacterCard", () => {
  it("muestra las barras actuales y el estado de sangrado", () => {
    render(<PartyCharacterCard character={character} />);

    expect(screen.getByRole("heading", { name: /Explorador/ })).toBeTruthy();
    expect(screen.getByText("5/10")).toBeTruthy();
    expect(screen.getByText("10/10")).toBeTruthy();
    expect(screen.getByText("7/10")).toBeTruthy();
    expect(screen.getByRole("img", { name: "Sangrado" }).textContent).toBe("🩸2");
  });

  it("muestra el estado de cordura con las salas que quedan antes de huir", () => {
    render(<PartyCharacterCard character={{ ...character, sanity: { current: 0, max: 10 }, sanityZeroRooms: 1 }} />);

    expect(screen.getByRole("img", { name: "Locura" }).textContent).toBe("🌀2");
  });

  it("marca como caído a un personaje sin vida", () => {
    const { container } = render(<PartyCharacterCard character={{ ...character, alive: false }} />);

    expect(container.querySelector(".party-character-card.fallen")).toBeTruthy();
  });
});
