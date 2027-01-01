import { useState } from "react";
import { ExplorationScreen } from "../features/exploration/ExplorationScreen";
import { TitleScreen } from "../features/title/TitleScreen";
import { DEBUG_SCENARIOS, type DebugScenario } from "../game/debug/debug";
import type { Difficulty, RunState } from "../game/model/types";
import { getSettings } from "../persistence/settings";

interface RunSetup {
  difficulty: Difficulty;
  seed: number | null;
  scenario: DebugScenario | null;
  /** Partida guardada que se continúa. */
  savedRun?: RunState;
  savedPlayedMs?: number;
  /** Las partidas empezadas por URL son de prueba: no sustituyen a la guardada. */
  temporary?: boolean;
}

/** En modo desarrollador, `?seed=…&scenario=…` empieza la partida sin pasar por el título (docs/tecnico/herramientas.md). */
function readUrlSetup(): RunSetup | null {
  const params = new URLSearchParams(window.location.search);
  const seed = params.get("seed");
  const scenario = DEBUG_SCENARIOS.find((name) => name === params.get("scenario")) ?? null;
  if (!getSettings().devMode || (!seed && !scenario)) return null;
  return { difficulty: getSettings().difficulty, seed: seed && /^\d+$/.test(seed) ? Number(seed) : null, scenario, temporary: true };
}

export function App() {
  const [setup, setSetup] = useState<RunSetup | null>(readUrlSetup);

  if (!setup) {
    return <TitleScreen
      onStart={(difficulty, seed) => setSetup({ difficulty, seed, scenario: null })}
      onContinue={(run, playedMs) => setSetup({ difficulty: run.difficulty, seed: null, scenario: null, savedRun: run, savedPlayedMs: playedMs })}
    />;
  }

  return (
    <ExplorationScreen
      initialDifficulty={setup.difficulty}
      initialSeed={setup.seed}
      scenario={setup.scenario}
      savedRun={setup.savedRun}
      savedPlayedMs={setup.savedPlayedMs}
      autosave={!setup.temporary}
      onReturnToTitle={() => setSetup(null)}
    />
  );
}
