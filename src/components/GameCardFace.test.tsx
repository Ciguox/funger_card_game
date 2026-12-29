import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { GameCardFace } from "./GameCardFace";

describe("GameCardFace", () => {
  it("muestra definición, descripción y propietario de una carta", () => {
    render(<article><GameCardFace card={{ instanceId: "food-1", definitionId: "potato", ownerId: "hero" }} ownerName="Explorador" /></article>);

    expect(screen.getByRole("heading", { level: 3, name: "Patata" })).toBeTruthy();
    expect(screen.getByText("Recupera 2 de hambre.")).toBeTruthy();
    expect(screen.getByText("Explorador")).toBeTruthy();
  });
});
