import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";
import { reloadBestiary } from "../persistence/bestiary";
import { reloadSettings } from "../persistence/settings";

// jsdom no implementa matchMedia; las pantallas solo lo usan para compactar la mano.
window.matchMedia ??= ((media: string) => ({ matches: false, media, addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia;

afterEach(() => {
  cleanup();
  localStorage.clear();
  reloadSettings();
  reloadBestiary();
  window.history.replaceState(null, "", "/");
});
