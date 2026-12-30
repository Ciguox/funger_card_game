import { useState } from "react";
import type { Difficulty } from "../../game/model/types";
import { t } from "../../i18n";
import { updateSettings, useSettings, type AnimationSpeed } from "../../persistence/settings";
import { BestiaryScreen } from "../bestiary/BestiaryScreen";
import { SimulatorScreen } from "../simulator/SimulatorScreen";
import { TitleModal } from "./TitleModal";

const DIFFICULTIES: Difficulty[] = ["easy", "medium", "hard"];
const SPEEDS: AnimationSpeed[] = ["normal", "fast", "off"];

interface TitleScreenProps {
  /** `seed` es null para una partida con semilla aleatoria. */
  onStart: (difficulty: Difficulty, seed: number | null) => void;
}

export function TitleScreen({ onStart }: TitleScreenProps) {
  const settings = useSettings();
  const difficulty = settings.difficulty;
  const setDifficulty = (option: Difficulty) => updateSettings({ difficulty: option });
  // Los paneles se abren como modales para no desmontar el título ni repetir su animación de entrada.
  const [panel, setPanel] = useState<"settings" | "bestiary" | "simulator" | null>(null);
  const [seed, setSeed] = useState("");
  const closePanel = () => setPanel(null);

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

        <button className="title-start-button" onClick={() => onStart(difficulty, seed ? Number(seed) : null)}>
          {t.title.start}
          <span aria-hidden="true">↓</span>
        </button>
        <nav className="title-menu">
          <button className="title-settings-button" aria-haspopup="dialog" onClick={() => setPanel("bestiary")}>{t.bestiary.open}</button>
          <button className="title-settings-button" aria-haspopup="dialog" onClick={() => setPanel("settings")}>{t.settings.open}</button>
        </nav>
        <p className="title-footnote">{t.title.prototypeNote}</p>
      </section>
      {/* Un solo fondo para todos los modales: al cambiar de uno a otro sigue montado y no vuelve a aparecer. */}
      {panel && <div className="room-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) closePanel(); }}>
        {panel === "bestiary" && <BestiaryScreen onClose={closePanel} onOpenSimulator={() => setPanel("simulator")} />}
        {panel === "simulator" && <SimulatorScreen onClose={closePanel} onBack={() => setPanel("bestiary")} />}
        {panel === "settings" && (
          <TitleModal title={t.settings.title} eyebrow={t.settings.eyebrow} onClose={closePanel}>
            <fieldset>
              <legend>{t.settings.animationSpeed}</legend>
              <div className="title-settings-options">
                {SPEEDS.map((speed) => (
                  <label key={speed} className={settings.animationSpeed === speed ? "selected" : ""}>
                    <input type="radio" name="animation-speed" checked={settings.animationSpeed === speed} onChange={() => updateSettings({ animationSpeed: speed })} />
                    {t.settings.speeds[speed]}
                  </label>
                ))}
              </div>
            </fieldset>
            <label className="title-settings-field">
              <span>{t.settings.seed}</span>
              <input inputMode="numeric" value={seed} placeholder={t.settings.seedPlaceholder} onChange={(event) => setSeed(event.target.value.replace(/\D/g, "").slice(0, 10))} />
              <small>{t.settings.seedHint}</small>
            </label>
            <div className="title-settings-toggle">
              <span id="dev-mode-label"><strong>{t.settings.devMode}</strong><small>{t.settings.devModeHint}</small></span>
              <button
                className="toggle-switch"
                role="switch"
                aria-checked={settings.devMode}
                aria-labelledby="dev-mode-label"
                onClick={() => updateSettings({ devMode: !settings.devMode })}
              >
                <span aria-hidden="true" />
              </button>
            </div>
          </TitleModal>
        )}
      </div>}
    </main>
  );
}

function getDifficultyKey(difficulty: Difficulty): "easy" | "medium" | "hard" {
  return difficulty;
}
