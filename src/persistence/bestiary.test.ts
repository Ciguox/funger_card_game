import { describe, expect, it } from "vitest";
import { getBestiary, recordDefeats, reloadBestiary } from "./bestiary";

describe("bestiario guardado", () => {
  it("cuenta cada derrota por ficha y lo conserva entre sesiones", () => {
    recordDefeats(["zombie", "zombie", "guard"]);
    recordDefeats(["zombie"]);
    reloadBestiary();
    expect(getBestiary()).toEqual({ zombie: 3, guard: 1 });
  });

  it("descarta lo guardado que no es un contador válido", () => {
    localStorage.setItem("funger.bestiary.v1", JSON.stringify({ zombie: 2, guard: -1, pursuer_boss: "x" }));
    reloadBestiary();
    expect(getBestiary()).toEqual({ zombie: 2 });
    localStorage.setItem("funger.bestiary.v1", "{roto");
    reloadBestiary();
    expect(getBestiary()).toEqual({});
  });
});
