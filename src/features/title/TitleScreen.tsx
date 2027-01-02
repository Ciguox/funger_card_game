import { useState } from "react";
import type { Difficulty, RunState } from "../../game/model/types";
import { useEscape } from "../../components/useEscape";
import { getBossRoundLimit, getEnemyHealthMultiplier, getRoom, toMeters } from "../../game/run/run";
import { t } from "../../i18n";
import { useSavedRun } from "../../persistence/savedRun";
import { updateSettings, useSettings } from "../../persistence/settings";
import { CollectionScreen, type CollectionTab } from "../collection/CollectionScreen";
import { HistoryScreen } from "../history/HistoryScreen";
import { ResetProgress } from "../settings/ResetProgress";
import { SettingsModal } from "../settings/SettingsModal";
import { SimulatorScreen } from "../simulator/SimulatorScreen";
import { TitleModal } from "./TitleModal";

const DIFFICULTIES: Difficulty[] = ["easy", "medium", "hard"];

interface TitleScreenProps {
  /** `seed` es null para una partida con semilla aleatoria. */
  onStart: (difficulty: Difficulty, seed: number | null) => void;
  onContinue?: (run: RunState, playedMs: number) => void;
}

export function TitleScreen({ onStart, onContinue }: TitleScreenProps) {
  const settings = useSettings();
  const difficulty = settings.difficulty;
  const setDifficulty = (option: Difficulty) => updateSettings({ difficulty: option });
  // Los paneles se abren como modales para no desmontar el título ni repetir su animación de entrada.
  const [panel, setPanel] = useState<"settings" | "collection" | "simulator" | "history" | "confirm" | null>(null);
  // Al volver del simulador, la colección sigue en la misma pestaña.
  const [collectionTab, setCollectionTab] = useState<CollectionTab>("cards");
  const [seed, setSeed] = useState("");
  const closePanel = () => setPanel(null);
  const saved = useSavedRun();
  const savedGame = saved === "unreadable" ? null : saved;
  const savedRun = savedGame?.run;
  const start = () => onStart(difficulty, seed ? Number(seed) : null);
  useEscape(() => setPanel("settings"));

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
                  <span>{t.title.difficultyDetails(toMeters(getBossRoundLimit(option)), getEnemyHealthMultiplier(option))}</span>
                </span>
              </label>
            ))}
          </div>
          <p className="title-footnote">{t.title.difficultyNote}</p>
        </fieldset>

        {saved === "unreadable" && <p className="title-footnote" role="status">{t.title.unreadableSave}</p>}
        {savedGame && (
          <button className="title-start-button title-continue-button" onClick={() => onContinue?.(savedGame.run, savedGame.playedMs)}>
            <strong>{t.title.continue}</strong>
            <small>{describeRun(savedGame.run)}</small>
          </button>
        )}
        <button className={`title-start-button ${savedRun ? "secondary" : ""}`} onClick={savedRun ? () => setPanel("confirm") : start}>
          {t.title.start}
          <span aria-hidden="true">↓</span>
        </button>
        <nav className="title-menu">
          <button className="title-settings-button" aria-haspopup="dialog" onClick={() => setPanel("collection")}>{t.collection.title}</button>
          <button className="title-settings-button" aria-haspopup="dialog" onClick={() => setPanel("history")}>{t.history.open}</button>
          <button className="title-settings-button" aria-haspopup="dialog" onClick={() => setPanel("settings")}>{t.settings.open}</button>
        </nav>
      </section>
      {/* Un solo fondo para todos los modales: al cambiar de uno a otro sigue montado y no vuelve a aparecer. */}
      {panel && <div className="room-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) closePanel(); }}>
        {panel === "collection" && <CollectionScreen tab={collectionTab} onTabChange={setCollectionTab} onClose={closePanel} onOpenSimulator={() => setPanel("simulator")} />}
        {panel === "history" && <HistoryScreen onClose={closePanel} />}
        {panel === "simulator" && <SimulatorScreen onClose={closePanel} onBack={() => setPanel("collection")} />}
        {panel === "settings" && (
          <SettingsModal onClose={closePanel} footer={<ResetProgress />}>
            <label className="title-settings-field">
              <span>{t.settings.seed}</span>
              <input inputMode="numeric" value={seed} placeholder={t.settings.seedPlaceholder} onChange={(event) => setSeed(event.target.value.replace(/\D/g, "").slice(0, 10))} />
              <small>{t.settings.seedHint}</small>
            </label>
          </SettingsModal>
        )}
        {panel === "confirm" && (
          <TitleModal title={t.title.replaceTitle} onClose={closePanel}>
            <p className="title-modal-note">{t.title.replaceNote}</p>
            <div className="abandon-confirm">
              <button className="title-settings-button danger" onClick={start}>{t.title.replaceConfirm}</button>
              <button className="title-settings-button" onClick={closePanel}>{t.title.replaceCancel}</button>
            </div>
          </TitleModal>
        )}
      </div>}
    </main>
  );
}

/** Dónde se quedó la partida guardada y en qué dificultad. */
function describeRun(run: RunState): string {
  const room = getRoom(run, run.currentRoomId);
  const floor = run.dungeon.floors[room?.floor ?? 0];
  return `${t.exploration.floorRegion(floor.index + 1, t.regions[floor.region])} · ${t.exploration[run.difficulty]}`;
}
