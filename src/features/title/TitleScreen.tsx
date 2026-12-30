import { useState } from "react";
import type { Difficulty } from "../../game/model/types";
import { t } from "../../i18n";

const DIFFICULTIES: Difficulty[] = ["easy", "medium", "hard"];

interface TitleScreenProps {
  onStart: (difficulty: Difficulty) => void;
}

export function TitleScreen({ onStart }: TitleScreenProps) {
  const [difficulty, setDifficulty] = useState<Difficulty>("medium");

  return (
    <main className="title-screen">
      <div className="title-fade" aria-hidden="true" />
      <div className="title-atmosphere" aria-hidden="true"><span>✦</span><span>✦</span><span>✦</span></div>
      <section className="title-content" aria-labelledby="game-title">
        <p className="eyebrow">{t.title.eyebrow}</p>
        <h1 id="game-title">FUNGER<br /><span>CARD BATTLE</span></h1>
        <p className="title-tagline">{t.title.tagline}</p>

        <fieldset className="difficulty-picker">
          <legend>{t.title.chooseDifficulty}</legend>
          <div className="difficulty-options">
            {DIFFICULTIES.map((option) => (
              <label className={`difficulty-option ${difficulty === option ? "selected" : ""}`} key={option}>
                <input
                  type="radio"
                  name="difficulty"
                  value={option}
                  checked={difficulty === option}
                  onChange={() => setDifficulty(option)}
                />
                <span className="difficulty-option-heading">
                  <strong>{t.exploration[option]}</strong>
                  <span>{t.title.bossLimit[getDifficultyKey(option)]}</span>
                </span>
                <span className="difficulty-option-description">{t.title.difficultyDescription}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <button className="title-start-button" onClick={() => onStart(difficulty)}>
          {t.title.start}
          <span aria-hidden="true">↓</span>
        </button>
        <p className="title-footnote">{t.title.prototypeNote}</p>
      </section>
    </main>
  );
}

function getDifficultyKey(difficulty: Difficulty): "easy" | "medium" | "hard" {
  return difficulty;
}
