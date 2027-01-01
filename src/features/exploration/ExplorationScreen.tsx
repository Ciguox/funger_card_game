import { useEffect, useRef, useState } from "react";
import { getRegionBackground, getRegionScene, getRoomArt } from "../../components/art";
import { motionMs } from "../../components/motion";
import { applyScenario, type DebugScenario } from "../../game/debug/debug";
import { useSettings } from "../../persistence/settings";
import { recordDefeats } from "../../persistence/bestiary";
import { BESTIARY_ENEMY_IDS } from "../../game/content/enemies";
import { DebugPanel } from "../debug/DebugPanel";
import { CombatScreen } from "../combat/CombatScreen";
import { EmptyPartySlot, PartyCharacterCard } from "../../components/PartyCharacterCard";
import { useStatusTransitions } from "../../components/statusEffects";
import { DoorScene, type SceneExit } from "./DoorScene";
import { InventoryModal } from "../inventory/InventoryModal";
import { getCardDefinition } from "../../game/content/cards";
import { BETRAYAL_DELAY, getCharacterDefinition } from "../../game/content/characters";
import { EVENT_DEFINITIONS, getEventEffect } from "../../game/content/events";
import { canRestoreCharacter } from "../../game/engine/combat";
import { GameCardFace } from "../../components/GameCardFace";
import { MAX_INVENTORY_SIZE } from "../../game/content/items";
import { getRoomTypeName } from "../../game/generation/map";
import { calculateScore } from "../../game/run/score";
import { useFlip } from "../../components/useFlip";
import type { CardInstance, CharacterState, Difficulty, EnemyState, PendingRoomInteraction, RecruitRequirement, RoomNode, RunState } from "../../game/model/types";
import {
  createInitialRun,
  enterRoom,
  finishRoomCombat,
  getAvailableRoomIds,
  getBossRoundLimit,
  getRecruitError,
  getRecruitmentCost,
  getRecruitPayment,
  getRecruitRequirements,
  getRoom,
  getRoomDescription,
  getSacrificeCandidates,
  getSacrificeDelay,
  getRoomEncounter,
  getExplorationConsumables,
  getBossEncounter,
  getBossRoomEncounter,
  dismissRoomInteraction,
  moveCards,
  resolveRoomInteraction,
  reachBoss,
  useExplorationConsumable,
} from "../../game/run/run";
import type { RoomInteractionAction } from "../../game/run/run";
import { t } from "../../i18n";

interface ExplorationScreenProps {
  initialDifficulty: Difficulty;
  /** null: semilla aleatoria. */
  initialSeed?: number | null;
  /** Escenario de depuración con el que empieza la partida. */
  scenario?: DebugScenario | null;
  onReturnToTitle: () => void;
}

export function ExplorationScreen({ initialDifficulty, initialSeed = null, scenario = null, onReturnToTitle }: ExplorationScreenProps) {
  const [run, setRun] = useState<RunState>(() => {
    const created = { ...createInitialRun(initialSeed ?? undefined), difficulty: initialDifficulty };
    return scenario ? applyScenario(created, scenario) : created;
  });
  const { devMode } = useSettings();
  const [openRoomModalId, setOpenRoomModalId] = useState<string | null>(null);
  const [mapOverviewOpen, setMapOverviewOpen] = useState(false);
  const [showNextRoomContent, setShowNextRoomContent] = useState(true);
  const [revealAllMapRooms, setRevealAllMapRooms] = useState(false);
  const [inventoryOpen, setInventoryOpen] = useState(false);
  const [roomInteractionMessage, setRoomInteractionMessage] = useState("");
  const [selectedConsumableId, setSelectedConsumableId] = useState<string | null>(null);
  const [draggingConsumableId, setDraggingConsumableId] = useState<string | null>(null);
  const [draggingOverPartyId, setDraggingOverPartyId] = useState<string | null>(null);
  const [resourceEffect, setResourceEffect] = useState<{ id: number; targetCharacterId: string; resource: "health" | "hunger" | "sanity" } | null>(null);
  const resourceEffectSequence = useRef(0);
  const handLaneRef = useRef<HTMLDivElement>(null);
  const [handLaneWidth, setHandLaneWidth] = useState(0);
  const [compactHand, setCompactHand] = useState(false);
  const [restarting, setRestarting] = useState(false);
  const partyListRef = useRef<HTMLDivElement>(null);
  useFlip(partyListRef);
  const statusTransitions = useStatusTransitions(run.party, { paused: run.status === "combat" || run.status === "boss_combat" });
  const currentRoom = getRoom(run, run.currentRoomId);
  const modalRoom = getRoom(run, openRoomModalId);
  const availableIds = new Set(getAvailableRoomIds(run));
  const activeFloorIndex = currentRoom?.floor ?? 0;
  const shouldDecay = run.roomsEntered > 0 && run.roomsEntered % 2 === 0;
  const isCombatStatus = run.status === "combat" || run.status === "boss_combat";
  const isBossFight = run.status === "boss_combat";
  const finished = run.status === "defeat" || run.status === "victory";
  const encounter = isBossFight ? { enemies: getBossRoomEncounter(), nextSeed: run.seed }
    : currentRoom && run.status === "combat" ? getRoomEncounter(currentRoom.event, currentRoom.floor, run.seed) : null;
  // Las Escaleras ya muestran los colores del piso al que bajan.
  const activeRegion = run.dungeon.floors[currentRoom?.type === "stairs" ? activeFloorIndex + 1 : activeFloorIndex].region;
  const emptyPartySlots = Math.max(0, 4 - run.party.length);
  const explorationConsumables = getExplorationConsumables(run);
  const selectedConsumable = explorationConsumables.find((card) => card.instanceId === selectedConsumableId) ?? null;
  const draggingConsumable = explorationConsumables.find((card) => card.instanceId === draggingConsumableId) ?? null;
  const selectedConsumableDefinition = selectedConsumable ? getCardDefinition(selectedConsumable.definitionId) : null;
  const draggingConsumableDefinition = draggingConsumable ? getCardDefinition(draggingConsumable.definitionId) : null;
  const cardWidth = compactHand ? 140 : 180;
  const normalCardGap = 10;
  const naturalHandWidth = explorationConsumables.length * cardWidth + Math.max(0, explorationConsumables.length - 1) * normalCardGap;
  const shouldOverlapCards = explorationConsumables.length >= 9 || (explorationConsumables.length > 1 && handLaneWidth > 0 && naturalHandWidth > handLaneWidth);
  const cardStep = shouldOverlapCards
    ? handLaneWidth > 0 ? Math.max(12, (handLaneWidth - cardWidth) / (explorationConsumables.length - 1)) : cardWidth * 0.65
    : cardWidth;
  const cardOverlap = Math.max(0, cardWidth - cardStep);

  // El fondo de la página depende de la región del piso actual (estilos :root[data-region]) y de su ilustración.
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.region = activeRegion;
    root.dataset.regionArt = "";
    root.style.setProperty("--region-image", `url("${getRegionBackground(activeRegion)}")`);
    root.style.setProperty("--region-scene", `url("${getRegionScene(activeRegion)}")`);
    return () => {
      delete root.dataset.region;
      delete root.dataset.regionArt;
      root.style.removeProperty("--region-image");
      root.style.removeProperty("--region-scene");
    };
  }, [activeRegion]);

  useEffect(() => {
    if (!openRoomModalId && !mapOverviewOpen && !inventoryOpen) return;
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        closeRoomModal();
        setMapOverviewOpen(false);
        setInventoryOpen(false);
      }
    }
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [openRoomModalId, mapOverviewOpen, inventoryOpen]);

  useEffect(() => {
    const lane = handLaneRef.current;
    if (!lane) return;
    const updateWidth = () => {
      setHandLaneWidth(lane.clientWidth);
      setCompactHand(window.matchMedia("(max-width: 680px)").matches);
    };
    updateWidth();
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(updateWidth);
    observer?.observe(lane);
    window.addEventListener("resize", updateWidth);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", updateWidth);
    };
  }, [explorationConsumables.length]);

  function chooseRoom(roomId: string) {
    const room = getRoom(run, roomId);
    if (!room) return;
    setSelectedConsumableId(null);
    // Una sala con variantes (la Armería) solo sabe si hay combate después de entrar.
    const next = enterRoom(run, roomId);
    setRun(next);
    setOpenRoomModalId(next.status === "combat" ? null : roomId);
  }

  function onCombatFinished(result: "victory" | "defeat", party: CharacterState[], seed: number, roundsCompleted: number, bossDefeated: boolean, enemies: EnemyState[]) {
    setRun((current) => finishRoomCombat(current, result, party, seed, roundsCompleted, bossDefeated));
    // Solo las partidas reales desbloquean y cuentan entradas del bestiario.
    recordDefeats(enemies.filter((enemy) => enemy.defeated && BESTIARY_ENEMY_IDS.includes(enemy.definitionId)).map((enemy) => enemy.definitionId));
    // Si el combate deja otro evento en la sala (equipo, un personaje que se une…), se atiende en su modal.
    if (currentRoom && result === "victory" && !bossDefeated && combatReward(currentRoom.event)) setOpenRoomModalId(currentRoom.id);
  }

  function storeCombatLoot(card: CardInstance): boolean {
    if (run.inventory.length >= MAX_INVENTORY_SIZE) return false;
    setRun((current) => current.inventory.length >= MAX_INVENTORY_SIZE
      ? current
      : { ...current, inventory: [...current.inventory, card] });
    return true;
  }

  function closeRoomModal() {
    setOpenRoomModalId(null);
    setRoomInteractionMessage("");
    setRun((current) => dismissRoomInteraction(current));
  }

  function interactWithRoom(action: RoomInteractionAction) {
    const result = resolveRoomInteraction(run, action);
    setRun(result.run);
    // Un diálogo deja la sala abierta para mostrar la respuesta del personaje hasta volver al mapa.
    const closes = result.succeeded && !result.run.pendingRoomInteraction;
    setRoomInteractionMessage(closes ? "" : result.message);
    if (closes) setOpenRoomModalId(null);
  }

  function useSelectedConsumable(characterId: string, cardId = selectedConsumableId) {
    if (!cardId) return;
    const card = explorationConsumables.find((item) => item.instanceId === cardId);
    const result = useExplorationConsumable(run, cardId, characterId);
    if (result.succeeded) {
      setSelectedConsumableId(null);
      if (card) {
        const definition = getCardDefinition(card.definitionId);
        if (definition.kind === "restore" && definition.resource) setResourceEffect({ id: ++resourceEffectSequence.current, targetCharacterId: characterId, resource: definition.resource });
      }
    }
    setRoomInteractionMessage(result.succeeded ? "" : result.message);
    setRun(result.run);
  }

  /** Reinicia tras la animación de descenso (.descent-restart). */
  function restartDescent() {
    setRestarting(true);
    window.setTimeout(onReturnToTitle, motionMs(RESTART_ANIMATION_MS));
  }

  function canReceiveSelectedConsumable(character: CharacterState, definition = selectedConsumableDefinition) {
    return Boolean(character.alive && definition?.kind === "restore" && canRestoreCharacter(character, definition));
  }

  return (
    <main className={`app-shell exploration-screen ${restarting ? "descent-restart" : ""}`}>
      {devMode && !isCombatStatus && !finished && <DebugPanel run={run} onChange={setRun} />}
      {!isCombatStatus && <section className="intro-panel exploration-intro">
        <div>
          <p className="eyebrow">{t.exploration.dungeonFloors(run.dungeon.floors.length)}</p>
          <h1>{run.status === "defeat" ? t.exploration.defeat : run.status === "victory" ? t.exploration.victory : currentRoom ? `${t.exploration.floor(currentRoom.floor + 1)} · ${getRoomTypeName(currentRoom.type)}` : t.exploration.chooseStart}</h1>
        </div>
        <div className="round-card exploration-count" title={t.exploration.roomsVisited(run.roomsEntered)} aria-label={t.exploration.roomsVisited(run.roomsEntered)}>
          <strong>{run.roomsEntered.toString().padStart(2, "0")}</strong>
        </div>
      </section>}

      {isCombatStatus && currentRoom && encounter && (
        <div className="combat-embedded">
          <CombatScreen
            key={`${currentRoom.id}-${run.roomsEntered}`}
            roomTitle={isBossFight ? t.enemies.pursuerBoss : `${t.exploration.floor(currentRoom.floor + 1)} · ${getRoomTypeName(currentRoom.type)}`}
            roomsVisited={run.roomsEntered}
            party={run.party}
            enemies={encounter.enemies}
            seed={encounter.nextSeed}
            pursuitRounds={run.bossPursuitRounds}
            pursuitLimit={getBossRoundLimit(run.difficulty)}
            pursuitBoss={getBossEncounter()[0]}
            isBossFight={isBossFight}
            inventoryCount={run.inventory.length}
            onLootToInventory={storeCombatLoot}
            onFinish={onCombatFinished}
          />
        </div>
      )}

      {!isCombatStatus && (
        <div className="exploration-board">
          {finished && <ScorePanel run={run} restarting={restarting} onRestart={restartDescent} />}
          {!finished && <section className="panel route-panel">
            <div className="panel-heading route-panel-heading">
              <div><span className="eyebrow">{t.exploration.routes}</span><h2>{currentRoom?.type === "stairs" ? t.exploration.floorTransition(activeFloorIndex + 1, activeFloorIndex + 2) : currentRoom ? t.exploration.floor(activeFloorIndex + 1) : t.exploration.entranceFloor}</h2></div>
              <div className="route-tools">
                <span className="route-hint">{currentRoom?.type === "stairs" ? t.exploration.stairsHint : currentRoom ? t.exploration.layerProgress(currentRoom.layer + 1, run.dungeon.floors[activeFloorIndex].layers.length) : t.exploration.chooseConnectedRoom}</span>
                <button className="map-open-button" onClick={() => setShowNextRoomContent((show) => !show)}>{showNextRoomContent ? t.exploration.hideContents : t.exploration.showContents}</button>
                <button className="map-open-button" onClick={() => setMapOverviewOpen(true)}>{t.exploration.map}</button>
                <button className="map-open-button" onClick={() => setInventoryOpen(true)}>{t.common.inventory}</button>
              </div>
            </div>
            <FloorProgress run={run} activeFloorIndex={activeFloorIndex} />
            <LocalRouteChoices run={run} availableIds={availableIds} showContent={showNextRoomContent} onChooseRoom={chooseRoom} onReachBoss={() => setRun((current) => reachBoss(current))} />
          </section>}

          <aside className="panel party-travel-panel">
            <div className="panel-heading party-travel-heading">
              <div><span className="eyebrow">{t.common.party}</span><h2>{t.exploration.aliveCount(run.party.filter((member) => member.alive).length)}{run.fledCount > 0 && <small className="fled-count">{t.exploration.fledCount(run.fledCount)}</small>}</h2></div>
            </div>
            <div className="party-travel-list" ref={partyListRef}>
              {run.party.map((character) => {
                const selectedTarget = canReceiveSelectedConsumable(character);
                const draggingTarget = canReceiveSelectedConsumable(character, draggingConsumableDefinition);
                return <PartyCharacterCard
                  key={character.id}
                  data-flip-id={character.id}
                  character={character}
                  statusTransitions={statusTransitions[character.id]}
                  visualEffect={resourceEffect?.targetCharacterId === character.id ? { ...resourceEffect, kind: "resource" } : undefined}
                  className={`${selectedTarget ? "consumable-target aim-target" : ""} ${draggingTarget ? "drop-ready" : ""} ${draggingTarget && character.id === draggingOverPartyId ? "drop-target" : ""}`}
                  role={selectedTarget ? "button" : undefined}
                  tabIndex={selectedTarget ? 0 : undefined}
                  onClick={selectedTarget ? () => useSelectedConsumable(character.id) : undefined}
                  onKeyDown={(event) => {
                    if ((event.key === "Enter" || event.key === " ") && selectedTarget) {
                      event.preventDefault();
                      useSelectedConsumable(character.id);
                    }
                  }}
                  onDragOver={(event) => {
                    if (!draggingTarget) return;
                    event.preventDefault();
                    event.dataTransfer.dropEffect = "move";
                    setDraggingOverPartyId(character.id);
                  }}
                  onDragLeave={(event) => {
                    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDraggingOverPartyId(null);
                  }}
                  onDrop={(event) => {
                    if (!draggingTarget) return;
                    event.preventDefault();
                    useSelectedConsumable(character.id, event.dataTransfer.getData("text/plain"));
                    setDraggingOverPartyId(null);
                    setDraggingConsumableId(null);
                  }}
                />;
              })}
              {Array.from({ length: emptyPartySlots }, (_, index) => <EmptyPartySlot key={`empty-party-${index}`} />)}
            </div>
          </aside>

          {!finished && explorationConsumables.length > 0 && <section className="panel hand-panel combat-hand exploration-consumable-hand" aria-label={t.exploration.availableConsumables}>
            <div className="exploration-hand-heading"><div><span className="eyebrow">{t.exploration.provisions}</span><h3>{t.exploration.consumableHand}</h3></div><p>{selectedConsumableId ? t.exploration.chooseTarget : t.exploration.selectCardAndTarget}</p></div>
            {roomInteractionMessage && <p className="room-interaction-message">{roomInteractionMessage}</p>}
            <div className="hand-card-lane exploration-hand-lane" ref={handLaneRef}>
              <div className={`cards-row playable-cards ${shouldOverlapCards ? "hand-overlap" : ""}`} style={{ gap: shouldOverlapCards ? 0 : normalCardGap }}>
                {explorationConsumables.map((card, index) => <button key={card.instanceId} type="button" className={`card-preview playable-card exploration-consumable-card ${selectedConsumableId === card.instanceId ? "selected" : ""}`} style={{ marginLeft: index > 0 && shouldOverlapCards ? -cardOverlap : undefined }} draggable onClick={() => { setSelectedConsumableId((selected) => selected === card.instanceId ? null : card.instanceId); setRoomInteractionMessage(""); }} onDragStart={(event) => { event.dataTransfer.setData("text/plain", card.instanceId); event.dataTransfer.effectAllowed = "move"; setDraggingConsumableId(card.instanceId); setSelectedConsumableId(card.instanceId); }} onDragEnd={() => { setDraggingConsumableId(null); setDraggingOverPartyId(null); }} aria-pressed={selectedConsumableId === card.instanceId}><GameCardFace card={card} ownerName={t.common.inventory} /></button>)}
              </div>
            </div>
          </section>}
        </div>
      )}

      {openRoomModalId && modalRoom && (
        <div className="room-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) closeRoomModal(); }}>
          <section className="room-modal" role="dialog" aria-modal="true" aria-labelledby="room-modal-title">
            <button className="room-modal-close" aria-label={t.common.close} onClick={closeRoomModal}>×</button>
            <RoomArt type={modalRoom.type} icon={EVENT_DEFINITIONS[modalRoom.event].icon} className="room-modal-art" />
            <div className="room-modal-copy">
              <span className="eyebrow">{t.exploration.floor(modalRoom.floor + 1)} · {t.exploration.layerNumber(modalRoom.layer + 1)} · {t.exploration.roomNumber(modalRoom.position + 1)}</span>
              <h2 id="room-modal-title">{getRoomTypeName(modalRoom.type)}</h2>
              <p>{getRoomDescription(modalRoom)}</p>
              {shouldDecay && <p className="decay-note">{t.exploration.resourcesWear}</p>}
              <RoomInteractionPanel run={run} onAction={interactWithRoom} />
              {roomInteractionMessage && <p className="room-interaction-message">{roomInteractionMessage}</p>}
              <button className="modal-continue-button" onClick={closeRoomModal}>{t.exploration.roomBackToMap}</button>
            </div>
          </section>
        </div>
      )}

      {mapOverviewOpen && (
        <div className="map-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setMapOverviewOpen(false); }}>
          <section className="map-modal" role="dialog" aria-modal="true" aria-labelledby="map-modal-title">
            <div className="map-modal-heading"><div><span className="eyebrow">{t.exploration.mapOverviewEyebrow}</span><h2 id="map-modal-title">{t.exploration.mapOverview}</h2></div><button className="room-modal-close" aria-label={t.common.close} onClick={() => setMapOverviewOpen(false)}>×</button></div>
            {devMode && <div className="map-debug-controls"><button className="map-open-button" onClick={() => setRevealAllMapRooms((show) => !show)}>{revealAllMapRooms ? t.exploration.hideRooms : t.exploration.showRooms}</button></div>}
            <DungeonOverviewMap run={run} revealAllRooms={revealAllMapRooms} />
          </section>
        </div>
      )}

      {inventoryOpen && <InventoryModal run={run} onMove={(cardIds, destinationId) => setRun((current) => moveCards(current, cardIds, destinationId))} onClose={() => setInventoryOpen(false)} />}

    </main>
  );
}

/** Lo que dura la animación de reinicio antes de volver al título. */
const RESTART_ANIMATION_MS = 900;

/** Puntuación final como una operación: cada término con lo que suma, el multiplicador de dificultad y el total. */
function ScorePanel({ run, restarting, onRestart }: { run: RunState; restarting: boolean; onRestart: () => void }) {
  const score = calculateScore(run);
  const texts = t.score;
  const multiplier = score.multiplier.toLocaleString("es-ES");
  const room = getRoom(run, run.currentRoomId);
  return (
    <section className="panel score-panel" aria-labelledby="score-title">
      <span className="eyebrow">{texts.eyebrow}</span>
      <h2 id="score-title">{texts.total(score.total)}</h2>
      <ol className="score-operation">
        {score.terms.map((term, index) => <li key={term.id}><span className="score-operator">{index === 0 ? "" : "+"}</span><span>{texts.terms[term.id]}</span><span className="score-detail">{term.points === 1 ? "" : `${term.count} × ${term.points}`}</span><strong>{term.value}</strong></li>)}
        <li className="score-subtotal"><span className="score-operator">=</span><span>{texts.subtotal}</span><span /><strong>{score.subtotal}</strong></li>
        <li><span className="score-operator">×</span><span>{texts.difficulty(t.exploration[run.difficulty])}</span><span /><strong>{multiplier}</strong></li>
        <li className="score-total"><span className="score-operator">=</span><span>{texts.final}</span><span /><strong>{score.total}</strong></li>
      </ol>
      <p className="score-formula">{`(${score.terms.map((term) => term.value).join(" + ")}) × ${multiplier} = ${score.total}`}</p>
      <p className="score-stats">{texts.stats(run.deathCount, run.fledCount, room ? texts.depth(room.floor + 1, room.type === "stairs" ? null : room.layer + 1) : texts.entrance, run.dungeon.seed)}</p>
      <button className="restart-button new-run-button" disabled={restarting} onClick={onRestart}>{t.exploration.startAnother}</button>
    </section>
  );
}

function FloorProgress({ run, activeFloorIndex }: { run: RunState; activeFloorIndex: number }) {
  return (
    <div className="floor-progress" aria-label={t.exploration.mapProgress}>
      {run.dungeon.floors.map((floor) => {
        const status = floor.index < activeFloorIndex ? "cleared" : floor.index === activeFloorIndex ? "active" : "future";
        return <div key={floor.index} className={`floor-chip ${status}`}><span>{status === "cleared" ? "✓" : String(floor.index + 1).padStart(2, "0")}</span><small>{status === "future" ? t.exploration.floor(floor.index + 1) : t.exploration.floorRegion(floor.index + 1, t.regions[floor.region])}</small></div>;
      })}
      <span className="floor-progress-line" />
    </div>
  );
}

function RoomInteractionPanel({ run, onAction }: { run: RunState; onAction: (action: RoomInteractionAction) => void }) {
  const interaction = run.pendingRoomInteraction;
  if (!interaction) return null;

  if (interaction.kind === "food") {
    const rewards = new Map<string, number>();
    for (const itemId of interaction.choices) rewards.set(itemId, (rewards.get(itemId) ?? 0) + 1);
    return <div className="room-interaction-options"><h3>{t.events[interaction.event].name}</h3><div className="pantry-reward-list">{[...rewards].map(([itemId, quantity]) => <span key={itemId}><strong>×{quantity}</strong> {getCardDefinition(itemId).name}</span>)}</div><button onClick={() => onAction({ kind: "claim_food" })}><strong>{t.exploration.roomContents.collectProvisions(interaction.choices.length)}</strong><small>{t.exploration.roomContents.storedInInventory}</small></button></div>;
  }
  if (interaction.kind === "recruitment") return <RecruitmentDialogue key={interaction.roomId} run={run} interaction={interaction} onAction={onAction} />;
  if (interaction.kind === "whispers") {
    return <div className="room-interaction-options"><h3>{t.events.whispers.name}</h3><p>{t.exploration.roomContents.whisperDetails}</p>{run.party.filter((character) => character.alive && character.sanity.current > 0).map((character) => <button key={character.id} onClick={() => onAction({ kind: "whisper", characterId: character.id })}><strong>{character.name}</strong><small>{t.exploration.roomContents.sanity(character.sanity.current)}</small></button>)}<button className="room-option-secondary" onClick={() => onAction({ kind: "ignore" })}>{t.exploration.roomContents.ignoreWhispers}</button></div>;
  }
  if (interaction.kind === "altar") {
    const effect = getEventEffect("altar");
    const remaining = effect.kind === "altar" ? effect.maxCards - interaction.sacrificed : 0;
    return <div className="room-interaction-options"><h3>{t.events.altar.name}</h3><p>{t.exploration.roomContents.altarDetails(remaining)}</p>{getSacrificeCandidates(run).map((card) => {
      const ownerName = run.party.find((member) => member.id === card.ownerId)?.name ?? t.common.inventory;
      return <button key={card.instanceId} onClick={() => onAction({ kind: "sacrifice", cardId: card.instanceId })}><strong>{t.exploration.roomContents.sacrifice(getCardDefinition(card.definitionId).name, ownerName, getSacrificeDelay(card.definitionId))}</strong><small>{getCardDefinition(card.definitionId).description}</small></button>;
    })}<button className="room-option-secondary" onClick={() => onAction({ kind: "dismiss" })}>{t.exploration.roomContents.leaveAltar}</button></div>;
  }
  if (interaction.kind === "item") {
    return <div className="room-interaction-options"><h3>{t.events[interaction.event].name}</h3><p>{interaction.choices.length > 1 ? t.exploration.roomContents.chooseItem : t.exploration.roomContents.storedInInventory}</p>{interaction.choices.map((itemId, index) => <button key={`${itemId}-${index}`} onClick={() => onAction({ kind: "claim", itemId })}><strong>{getCardDefinition(itemId).name}</strong><small>{getCardDefinition(itemId).description}</small></button>)}</div>;
  }
  return null;
}

function RecruitmentDialogue({ run, interaction, onAction }: { run: RunState; interaction: Extract<PendingRoomInteraction, { kind: "recruitment" }>; onAction: (action: RoomInteractionAction) => void }) {
  const character = getCharacterDefinition(interaction.characterId);
  const floor = getRoom(run, interaction.roomId)?.floor ?? 0;
  const [talking, setTalking] = useState(false);
  const node = interaction.nodeId ? character.dialogue[interaction.nodeId] : null;
  if (!node) return <div className="room-interaction-options"><h3>{character.name}</h3></div>;
  const texts = t.exploration.roomContents;
  if (!talking) {
    return (
      <div className="room-interaction-options">
        <h3>{character.name}</h3>
        <p><em>{character.story}</em></p>
        <button onClick={() => setTalking(true)}><strong>{texts.talk}</strong></button>
        <button className="room-option-secondary" onClick={() => onAction({ kind: "betray" })}><strong>{texts.betray(BETRAYAL_DELAY)}</strong></button>
        <button className="room-option-secondary" onClick={() => onAction({ kind: "dismiss" })}><strong>{texts.abandon}</strong></button>
      </div>
    );
  }
  const payment = getRecruitPayment(run, character.id, floor);
  const recruitError = getRecruitError(run, character.id, payment);
  const cards = [...run.inventory, ...run.party.flatMap((member) => member.deck)];
  const paymentNames = payment.map((id) => getCardDefinition(cards.find((card) => card.instanceId === id)!.definitionId).name);
  return (
    <div className="room-interaction-options">
      <h3>{character.name}</h3>
      <p>{node.text}</p>
      {node.options.some((option) => option.recruit) && <>
        <h3>{texts.recruitmentRequirements}</h3>
        {getRecruitRequirements(character).map((requirement, index) => <p key={index} className="recruitment-cost-note">{describeRequirement(run, character.id, requirement, floor)}</p>)}
      </>}
      {node.options.map((option, optionIndex) => <button key={optionIndex} disabled={option.recruit && recruitError !== null} title={option.recruit ? recruitError ?? undefined : undefined} onClick={() => onAction({ kind: "dialogue", optionIndex })}><strong>{option.text}</strong>{option.recruit && paymentNames.length > 0 && <small>{texts.handOver(paymentNames.join(", "))}</small>}</button>)}
      <button className="room-option-secondary" onClick={() => onAction({ kind: "betray" })}><strong>{texts.betray(BETRAYAL_DELAY)}</strong></button>
    </div>
  );
}

function describeRequirement(run: RunState, characterId: string, requirement: RecruitRequirement, floor: number): string {
  const texts = t.exploration.recruitRequirements;
  switch (requirement.kind) {
    case "giveRestore": return texts.giveRestore(requirement.amount ?? getRecruitmentCost(floor));
    case "giveCard": return texts.giveCard(getCardDefinition(requirement.definitionId).name);
    case "floor": return texts.floor(requirement.floor + 1);
    case "encounters": return texts.encounters(requirement.count, run.characterEncounters[characterId] ?? 0);
  }
}

/** Ilustración de la sección o, mientras no la tenga, el emoji indicado. */
function RoomArt({ type, icon, className }: { type: RoomNode["type"]; icon: string; className: string }) {
  const art = getRoomArt(type);
  return <span className={`${className} ${art ? "has-art" : ""}`}>{art ? <img src={art} alt="" draggable={false} /> : icon}</span>;
}

function LocalRouteChoices({ run, availableIds, showContent, onChooseRoom, onReachBoss }: { run: RunState; availableIds: Set<string>; showContent: boolean; onChooseRoom: (roomId: string) => void; onReachBoss: () => void }) {
  const currentRoom = getRoom(run, run.currentRoomId);
  const availableRooms = [...availableIds].map((id) => getRoom(run, id)).filter((room): room is RoomNode => room !== null);
  const atFinalExit = Boolean(currentRoom && currentRoom.floor === run.dungeon.floors.length - 1 && currentRoom.layer === run.dungeon.floors[currentRoom.floor].layers.length - 1 && run.completedRoomIds.includes(currentRoom.id));
  const bossAvailable = atFinalExit && run.status === "exploring";
  if (availableRooms.length === 0 && !bossAvailable) return <p className="no-route-options">{t.exploration.noRoutes}</p>;
  const exits: SceneExit[] = availableRooms.map((room) => ({ id: room.id, roomType: room.type, name: getRoomTypeName(room.type), content: showContent ? t.events[room.event].name : null, onEnter: () => onChooseRoom(room.id) }));
  if (bossAvailable) exits.push({ id: run.dungeon.bossId, roomType: null, name: t.exploration.boss, content: null, onEnter: onReachBoss });
  return <DoorScene key={run.currentRoomId ?? "entrance"} exits={exits} />;
}

function DungeonOverviewMap({ run, revealAllRooms }: { run: RunState; revealAllRooms: boolean }) {
  const bossFloor = run.dungeon.floors[run.dungeon.floors.length - 1];
  const finalLayerIndex = bossFloor.layers.length - 1;
  const visibleRoomIds = new Set([...run.visitedRoomIds, ...run.revealedRoomIds, ...getAvailableRoomIds(run)]);
  const layers = run.dungeon.floors.flatMap((floor) => floor.layers.flatMap((rooms, layer) => {
    const showLayer = rooms.some((room) => visibleRoomIds.has(room.id)) && !(floor.index === bossFloor.index && layer === finalLayerIndex);
    return showLayer ? [{ rooms, floor: floor.index, layer }] : [];
  }));
  const shownStairs = run.dungeon.transitionRooms.filter((room) => visibleRoomIds.has(room.id));
  const columns: Array<{ kind: "layer" | "stairs" | "ellipsis"; rooms: RoomNode[]; floor: number; layer: number; id: string }> = [];
  for (const layer of layers) {
    columns.push({ kind: "layer", rooms: layer.rooms, floor: layer.floor, layer: layer.layer, id: `layer-${layer.floor}-${layer.layer}` });
    const stairs = shownStairs.find((room) => room.floor === layer.floor && room.layer === layer.layer + 1);
    if (stairs) columns.push({ kind: "stairs", rooms: [stairs], floor: stairs.floor, layer: stairs.layer, id: stairs.id });
  }
  columns.push({ kind: "ellipsis", rooms: [], floor: bossFloor.index, layer: finalLayerIndex, id: "route-ellipsis" });
  const startX = 168;
  const layerGap = 168;
  const bossX = startX + columns.length * layerGap;
  const mapWidth = bossX + 80;
  const maxRooms = Math.max(1, ...columns.map((layer) => layer.rooms.length));
  const height = Math.max(260, 74 + maxRooms * 58);
  const positions = new Map<string, { x: number; y: number }>();
  columns.forEach((column, columnIndex) => column.rooms.forEach((room, index) => positions.set(room.id, { x: startX + columnIndex * layerGap, y: height / 2 + (index - (column.rooms.length - 1) / 2) * 58 })));
  const entranceY = height / 2;
  const firstRooms = columns[0]?.kind === "layer" && columns[0].floor === 0 && columns[0].layer === 0 ? columns[0].rooms : [];
  let lastVisibleRooms: RoomNode[] = [];
  for (const column of columns) if (column.rooms.length > 0) lastVisibleRooms = column.rooms;
  const ellipsisX = startX + (columns.length - 1) * layerGap;

  return (
    <div className="route-map-scroll overview-map-scroll">
      <div className="overview-map" style={{ width: mapWidth, height }}>
        <svg className="map-lines" viewBox={`0 0 ${mapWidth} ${height}`} aria-hidden="true">
          {firstRooms.map((room) => { const point = positions.get(room.id)!; return <line key={`entry-${room.id}`} className="map-line" x1="42" y1={entranceY} x2={point.x} y2={point.y} />; })}
          {run.dungeon.connections.map((connection) => { const from = positions.get(connection.from); const to = positions.get(connection.to); return from && to ? <line key={`${connection.from}-${connection.to}`} className="map-line" x1={from.x} y1={from.y} x2={to.x} y2={to.y} /> : null; })}
          {lastVisibleRooms.map((room) => { const point = positions.get(room.id); return point ? <line key={`ellipsis-${room.id}`} className="map-line" x1={point.x} y1={point.y} x2={ellipsisX} y2={entranceY} /> : null; })}
          <line className="map-line" x1={ellipsisX} y1={entranceY} x2={bossX} y2={entranceY} />
        </svg>
        <div className="overview-map-label" style={{ left: 42, top: 12 }}>{t.exploration.entrance}</div>
        {columns.map((column, columnIndex) => <div className="overview-map-label" key={column.id} style={{ left: startX + columnIndex * layerGap, top: 12 }}>{column.kind === "stairs" ? t.rooms.stairs : column.kind === "ellipsis" ? "" : t.exploration.floorLayer(column.floor + 1, column.layer + 1)}</div>)}
        <div className="overview-map-label" style={{ left: bossX, top: 12 }}>{t.exploration.boss}</div>
        <div className="overview-entrance" style={{ left: 42, top: entranceY }}>⬇️</div>
        {columns.flatMap((layer) => layer.rooms.map((room) => {
          const point = positions.get(room.id)!;
          const revealed = run.visitedRoomIds.includes(room.id) || run.revealedRoomIds.includes(room.id);
          const isCurrent = run.currentRoomId === room.id;
          const showContent = revealed || revealAllRooms;
          return <div key={room.id} className={`overview-room ${showContent ? "revealed" : "unrevealed"} ${isCurrent ? "overview-current" : ""}`} style={{ left: point.x, top: point.y }}><span>{showContent ? EVENT_DEFINITIONS[room.event].icon : "?"}</span><strong>{showContent ? roomShortName(room) : t.exploration.hiddenRoom}</strong>{isCurrent && <i className="current-pulse" />}</div>;
        }))}
        <div className="overview-ellipsis" style={{ left: ellipsisX, top: entranceY }}>...</div>
        <div className="overview-boss" style={{ left: bossX, top: entranceY }}><span>👁️</span><strong>{t.exploration.boss}</strong></div>
      </div>
    </div>
  );
}

function roomShortName(room: RoomNode): string {
  return room.type === "stairs" ? t.rooms.stairs : `${t.rooms[room.type]} · ${t.events[room.event].name}`;
}

/** Evento que deja en la sala vencer su combate, si lo hay. */
function combatReward(event: RoomNode["event"]) {
  const effect = getEventEffect(event);
  return effect.kind === "combat" ? effect.reward : undefined;
}

