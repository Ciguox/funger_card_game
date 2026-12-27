import { useMemo, useState } from "react";
import { getCardDefinition } from "../../game/content/cards";
import { endPlayerPhase, playCard, resolveEnemyPhase } from "../../game/engine/combat";
import type { BodyPartName, CardInstance, CombatState, EnemyState } from "../../game/model/types";
import { createDemoCombat } from "../../game/run/createDemoCombat";

const PART_LABELS: Record<BodyPartName, string> = { head: "Cabeza", torso: "Torso", legs: "Piernas" };

export function CombatScreen() {
  const [game, setGame] = useState<CombatState>(() => createDemoCombat());
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const [message, setMessage] = useState("Elige una carta de tu mano.");
  const selectedCard = game.hand.find((card) => card.instanceId === selectedCardId) ?? null;
  const selectedDefinition = useMemo(
    () => selectedCard ? getCardDefinition(selectedCard.definitionId) : null,
    [selectedCard],
  );

  function useCard(targetId: string, part?: BodyPartName) {
    if (!selectedCard) return;
    const result = playCard(game, selectedCard.instanceId, targetId, part);
    setGame(result.state);
    setMessage(result.message);
    if (result.succeeded) setSelectedCardId(null);
  }

  function endTurn() {
    const ended = endPlayerPhase(game);
    if (!ended.succeeded) {
      setMessage(ended.message);
      return;
    }
    const resolved = resolveEnemyPhase(ended.state);
    setGame(resolved.state);
    setSelectedCardId(null);
    setMessage(resolved.state.log[resolved.state.log.length - 1] ?? resolved.message);
  }

  function restart() {
    setGame(createDemoCombat((Date.now() >>> 0) || 1));
    setSelectedCardId(null);
    setMessage("Nuevo combate. Elige una carta de tu mano.");
  }

  const finished = game.phase === "victory" || game.phase === "defeat";

  return (
    <main className="app-shell combat-screen">
      <header className="topline">
        <span className="eyebrow">Prototipo · Fase 2</span>
        <span className={`status-pill ${game.phase === "enemy" ? "enemy-phase-pill" : ""}`}>
          {game.phase === "player" ? "Tu fase" : game.phase === "enemy" ? "Fase enemiga" : game.phase === "victory" ? "Victoria" : "Derrota"}
        </span>
      </header>

      <section className="intro-panel combat-intro">
        <div>
          <p className="eyebrow">Funger Card Battle · Encuentro de prueba</p>
          <h1>{game.phase === "victory" ? "La sala queda en silencio." : game.phase === "defeat" ? "La expedición termina aquí." : "Sobrevive a la sala."}</h1>
          <p className="intro-copy">Juega cartas, elige la parte del cuerpo y prepárate para las intenciones enemigas.</p>
        </div>
        <div className="round-card">
          <span>Ronda</span>
          <strong>{game.round.toString().padStart(2, "0")}</strong>
          <small>{game.hand.length} cartas en mano</small>
        </div>
      </section>

      <div className="combat-layout">
        <section className="battlefield" aria-label="Campo de combate">
          <div className="section-label"><span className="eyebrow">Enemigos</span><span>{game.enemies.filter((enemy) => !enemy.defeated).length} en pie</span></div>
          <div className="enemy-list">
            {game.enemies.map((enemy) => (
              <EnemyPanel
                key={enemy.id}
                enemy={enemy}
                selectedDefinition={selectedDefinition}
                onTarget={(part) => useCard(enemy.id, part)}
              />
            ))}
          </div>
          <div className="section-label party-label"><span className="eyebrow">Party</span><span>{game.party.filter((member) => member.alive).length} con vida</span></div>
          <div className="party-list">
            {game.party.map((character) => (
              <article className={`panel party-card ${character.alive ? "" : "fallen"}`} key={character.id}>
                <div className="party-card-heading">
                  <div><span className="eyebrow">{character.alive ? "Integrante" : "Caído"}</span><h2>{character.name}</h2></div>
                  <span className="health-number">{character.health.current}/{character.health.max} vida</span>
                </div>
                <Resource label="Vida" current={character.health.current} max={character.health.max} color="red" />
                <div className="resource-pair">
                  <Resource label="Hambre" current={character.hunger.current} max={character.hunger.max} color="gold" />
                  <Resource label="Cordura" current={character.sanity.current} max={character.sanity.max} color="blue" />
                </div>
                <div className="party-status-row">
                  <span className={character.bleeding ? "bleed-status active" : "bleed-status"}>{character.bleeding ? "🩸 Sangrando" : "Sin sangrado"}</span>
                  <span>{character.drawPile.length} en robo · {character.discardPile.length} en descarte</span>
                </div>
                {selectedDefinition && selectedDefinition.kind !== "attack" && character.alive && (
                  <button className="target-party-button" onClick={() => useCard(character.id)}>
                    {selectedDefinition.kind === "block" ? "Proteger" : "Usar aquí"}
                  </button>
                )}
              </article>
            ))}
          </div>
        </section>

        <aside className="combat-sidebar">
          <section className="panel action-panel">
            <div className="panel-heading"><div><span className="eyebrow">Acción</span><h2>{selectedDefinition ? selectedDefinition.name : "Elige una carta"}</h2></div></div>
            <p className="action-message">{selectedDefinition ? `${selectedDefinition.description} ${selectedDefinition.kind === "attack" ? "Ahora elige enemigo y parte." : "Ahora elige a quién aplicar el efecto."}` : message}</p>
            {selectedCard && <button className="quiet-button" onClick={() => setSelectedCardId(null)}>Cancelar selección</button>}
            <button className="end-turn-button" disabled={game.phase !== "player" || finished} onClick={endTurn}>
              {game.phase === "enemy" ? "Resolviendo enemigos…" : "Terminar fase"}
            </button>
            {finished && <button className="restart-button" onClick={restart}>Empezar otro combate</button>}
          </section>

          <section className="panel log-panel">
            <div className="panel-heading"><div><span className="eyebrow">Registro</span><h2>Últimos sucesos</h2></div></div>
            <ol className="combat-log">
              {game.log.slice(-7).map((entry, index) => <li key={`${game.log.length - 7 + index}-${entry}`}>{entry}</li>)}
            </ol>
          </section>
        </aside>
      </div>

      <section className="panel hand-panel combat-hand">
        <div className="panel-heading hand-heading">
          <div><span className="eyebrow">Mano común</span><h2>Cartas disponibles</h2></div>
          <span className="hand-count">{game.hand.length} cartas</span>
        </div>
        <div className="cards-row playable-cards">
          {game.hand.map((card) => <CardButton key={card.instanceId} card={card} game={game} selected={card.instanceId === selectedCardId} disabled={game.phase !== "player" || finished} onClick={() => setSelectedCardId(card.instanceId)} />)}
          {game.hand.length === 0 && <p className="empty-hand">No quedan cartas en la mano. Termina la fase para continuar.</p>}
        </div>
      </section>
      <footer className="footer-note">Los objetivos enemigos se eligen al preparar la fase y permanecen ocultos hasta que actúan.</footer>
    </main>
  );
}

function CardButton({ card, game, selected, disabled, onClick }: { card: CardInstance; game: CombatState; selected: boolean; disabled: boolean; onClick: () => void }) {
  const definition = getCardDefinition(card.definitionId);
  const owner = game.party.find((member) => member.id === card.ownerId);
  const cost = definition.kind === "attack" && definition.hungerCost > 0 ? ` · ${definition.hungerCost} hambre` : "";
  return (
    <button className={`card-preview playable-card ${selected ? "selected" : ""}`} disabled={disabled || !owner?.alive} onClick={onClick}>
      <span className={`card-type ${definition.kind}`}>{definition.kind === "attack" ? "Ataque" : definition.kind === "block" ? "Bloqueo" : "Consumible"}{cost}</span>
      <h3>{definition.name}</h3>
      <p>{definition.description}</p>
      <small>Dueño: {owner?.name ?? "Desconocido"}</small>
    </button>
  );
}

function EnemyPanel({ enemy, selectedDefinition, onTarget }: { enemy: EnemyState; selectedDefinition: ReturnType<typeof getCardDefinition> | null; onTarget: (part: BodyPartName) => void }) {
  const targetable = selectedDefinition?.kind === "attack" && !enemy.defeated;
  const intent = enemy.intent;
  return (
    <article className={`panel enemy-panel ${enemy.rage ? "is-raging" : ""} ${enemy.defeated ? "defeated" : ""}`}>
      <div className="enemy-panel-top">
        <div><span className="eyebrow">{enemy.definitionId === "zombie" ? "No muerto" : "Humano"}</span><h2>{enemy.name}</h2></div>
        <div className="enemy-right">
          {intent && !enemy.defeated && <span className="intent-icon" title={`${intent.label}: ${intent.description}`}>{intent.icon}<span>{intent.label}</span></span>}
          {enemy.rage && <span className="rage-label">IRA</span>}
          {enemy.defeated && <span className="defeated-label">Derrotado</span>}
        </div>
      </div>
      <div className="enemy-parts">
        {(["head", "torso", "legs"] as BodyPartName[]).map((part) => {
          const value = enemy.parts[part];
          return (
            <div className={`enemy-part ${value.current === 0 ? "destroyed" : ""}`} key={part}>
              <div className="part-line"><span>{PART_LABELS[part]}</span><strong>{value.current}/{value.max}</strong></div>
              <div className="part-meter"><span style={{ width: `${(value.current / value.max) * 100}%` }} /></div>
              {targetable && value.current > 0 && <button className="aim-button" onClick={() => onTarget(part)}>Atacar {PART_LABELS[part].toLowerCase()}</button>}
            </div>
          );
        })}
      </div>
      {enemy.stealCount > 0 && <p className="stolen-note">Cartas retenidas por Soborno: {enemy.stealCount}/3</p>}
    </article>
  );
}

function Resource({ label, current, max, color }: { label: string; current: number; max: number; color: string }) {
  return (
    <div className="resource-row">
      <div className="resource-label"><span>{label}</span><strong>{current}/{max}</strong></div>
      <div className="meter"><span className={`meter-fill ${color}`} style={{ width: `${max > 0 ? (current / max) * 100 : 0}%` }} /></div>
    </div>
  );
}
