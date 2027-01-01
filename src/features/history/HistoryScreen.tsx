import { useState } from "react";
import { describeDefeat } from "../../components/defeat";
import { motionMs } from "../../components/motion";
import { getCharacterDefinition } from "../../game/content/characters";
import { EVENT_DEFINITIONS } from "../../game/content/events";
import { toMeters } from "../../game/run/run";
import { t } from "../../i18n";
import { useResults, type RunResult } from "../../persistence/results";
import { TitleModal } from "../title/TitleModal";

/** Partidas terminadas: la lista a la izquierda y, a la derecha, el resumen y la ruta de la elegida. */
export function HistoryScreen({ onClose }: { onClose: () => void }) {
  const results = useResults();
  const [selectedId, setSelectedId] = useState(results[0]?.id);
  const selected = results.find((result) => result.id === selectedId) ?? results[0];
  const texts = t.history;
  // Las partidas con herramientas de depuración se ven, pero no cuentan para el resumen.
  const real = results.filter((result) => !result.debugUsed);

  return (
    <TitleModal
      wide
      title={texts.title}
      onClose={onClose}
      actions={selected && <button className="map-open-button" onClick={() => exportResults(results)}>{texts.export}</button>}
    >
      <p className="title-modal-note">{results.length === 0 ? texts.empty : texts.summary(real.length, real.filter((result) => result.victory).length, Math.max(0, ...real.map((result) => result.score)))}</p>
      {selected && (
        <div className="bestiary-layout history-layout">
          <nav className="bestiary-list" aria-label={texts.title}>
            {results.map((result) => (
              <button key={result.id} aria-pressed={result === selected} onClick={() => setSelectedId(result.id)}>
                <span>{getEndIcon(result)} {texts.points(result.score)}</span>
                <small>{formatDate(result.finishedAt)}</small>
              </button>
            ))}
          </nav>
          <ResultDetails key={selected.id} result={selected} />
        </div>
      )}
    </TitleModal>
  );
}

function ResultDetails({ result }: { result: RunResult }) {
  const texts = t.history;
  const names = (ids: readonly string[]) => ids.map((id) => getCharacterDefinition(id).name).join(", ");
  const last = result.route[result.route.length - 1];
  const facts: [string, string][] = [
    [texts.difficulty, t.exploration[result.difficulty]],
    [texts.duration, texts.minutes(Math.floor(result.durationMs / 60_000), Math.floor(result.durationMs / 1000) % 60)],
    [texts.depth, last ? t.score.depth(last.floor + 1, last.type === "stairs" ? null : last.layer + 1) : t.score.entrance],
    [texts.boss, texts.meters(toMeters(result.bossRounds), toMeters(result.bossRoundLimit))],
    [texts.losses, texts.deathsAndFled(result.deaths, result.fled)],
    [texts.recruited, names(result.recruitedIds)],
    [texts.betrayed, names(result.betrayedIds)],
    [texts.seed, String(result.seed)],
  ];
  return (
    <article className="bestiary-entry history-entry" aria-label={texts.points(result.score)}>
      <h2>{result.victory ? texts.victory : result.defeat ? describeDefeat(result.defeat) : texts.defeat}</h2>
      {result.debugUsed && <p className="decay-note">{texts.debugUsed}</p>}
      <dl className="history-facts">
        {facts.filter(([, value]) => value).map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
      </dl>
      <h3>{texts.route}</h3>
      {result.regions.map((region, floor) => {
        const isLast = floor === result.regions.length - 1;
        return (
          <div key={floor} className="history-floor">
            <span>{t.exploration.floorRegion(floor + 1, t.regions[region])}</span>
            <ol>
              {result.route.map((room, index) => room.floor === floor && (
                <li key={index} style={stepDelay(index)} title={`${t.rooms[room.type]} · ${t.events[room.event].name}`}>
                  <span role="img" aria-label={`${t.rooms[room.type]} · ${t.events[room.event].name}`}>{EVENT_DEFINITIONS[room.event].icon}</span>
                </li>
              ))}
              {isLast && <li className="history-end" style={stepDelay(result.route.length)}><span aria-hidden="true">{getEndIcon(result)}</span></li>}
            </ol>
          </div>
        );
      })}
    </article>
  );
}

/** Cada nodo de la ruta aparece después del anterior. */
function stepDelay(index: number) {
  return { animationDelay: `${motionMs(index * 70)}ms` };
}

function getEndIcon(result: RunResult): string {
  if (result.victory) return "🏆";
  return result.defeat?.cause === "abandoned" ? "🏳️" : "💀";
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("es-ES", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

/** Descarga todos los resultados en JSON, para analizar el balance. */
function exportResults(results: readonly RunResult[]) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(results, null, 2)], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `funger-historial-${new Date().toISOString().slice(0, 10)}.json`;
  link.click();
  URL.revokeObjectURL(url);
}
