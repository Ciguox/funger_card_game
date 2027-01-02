import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";
import { reloadBestiary } from "../persistence/bestiary";
import { reloadCollection } from "../persistence/collection";
import { reloadResults } from "../persistence/results";
import { reloadSavedRun } from "../persistence/savedRun";
import { reloadSettings } from "../persistence/settings";

// jsdom no implementa matchMedia; las pantallas solo lo usan para compactar la mano.
window.matchMedia ??= ((media: string) => ({ matches: false, media, addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia;

afterEach(() => {
  cleanup();
  localStorage.clear();
  reloadSettings();
  reloadBestiary();
  reloadCollection();
  reloadSavedRun();
  reloadResults();
  window.history.replaceState(null, "", "/");
});
