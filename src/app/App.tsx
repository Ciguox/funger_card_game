import { useState } from "react";
import { ExplorationScreen } from "../features/exploration/ExplorationScreen";
import { TitleScreen } from "../features/title/TitleScreen";
import type { Difficulty } from "../game/model/types";

export function App() {
  const [selectedDifficulty, setSelectedDifficulty] = useState<Difficulty | null>(null);

  if (!selectedDifficulty) {
    return <TitleScreen onStart={setSelectedDifficulty} />;
  }

  return (
    <ExplorationScreen
      key={selectedDifficulty}
      initialDifficulty={selectedDifficulty}
      onReturnToTitle={() => setSelectedDifficulty(null)}
    />
  );
}
