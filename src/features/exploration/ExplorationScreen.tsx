import { useEffect, useRef, useState } from "react";
import { getRegionBackground, getRegionScene, getRoomArt } from "../../components/art";
import { motionMs } from "../../components/motion";
import { applyScenario, markDebugUsed, type DebugScenario } from "../../game/debug/debug";
import { useSettings } from "../../persistence/settings";
import { recordDefeats, recordEncounters } from "../../persistence/bestiary";
import { COMPANIONS } from "../../game/content/companions";
import { TUNING } from "../../game/content/tuning";
import { recordCards } from "../../persistence/collection";
import { BESTIARY_ENEMY_IDS } from "../../game/content/enemies";
import { recordResult } from "../../persistence/results";
import { savePlayTime, saveRun } from "../../persistence/savedRun";
import { GameMenu } from "../settings/GameMenu";
import { DebugPanel } from "../debug/DebugPanel";
import { CombatScreen } from "../combat/CombatScreen";
import { EmptyPartySlot, PartyCharacterCard } from "../../components/PartyCharacterCard";
import { useStatusTransitions } from "../../components/statusEffects";
import { AltarModal } from "./AltarModal";
import { DoorScene, type SceneExit } from "./DoorScene";
import { LookBack } from "./LookBack";
import { usePlayTime } from "./usePlayTime";
import { RecruitmentModal } from "./RecruitmentModal";
import { InventoryModal } from "../inventory/InventoryModal";
import { getCardDefinition } from "../../game/content/cards";
import { isCombatEvent } from "../../game/content/rooms";
import { EVENT_DEFINITIONS, getEventEffect } from "../../game/content/events";
import { canRestoreCharacter } from "../../game/engine/combat";
import { GameCardFace } from "../../components/GameCardFace";
import { getFoundCopies, MAX_INVENTORY_SIZE, MAX_PARTY_SIZE } from "../../game/content/items";
import { getRoomTypeName } from "../../game/generation/map";
import { summarizeRun } from "../../game/run/summary";
import { describeDefeat } from "../../components/defeat";
import { calculateScore } from "../../game/run/score";
import { useEscape } from "../../components/useEscape";
import { useFlip } from "../../components/useFlip";
import type { CardInstance, CharacterState, Difficulty, EnemyState, RoomNode, RunState } from "../../game/model/types";
import {
  abandonRun,
  createInitialRun,
  enterRoom,
  finishRoomCombat,
  getAvailableRoomIds,
  getBossRoundLimit,
  getEnemyHealthMultiplier,
  getRoom,
  getRoomDescription,
  getRoomEncounter,
  getExplorationConsumables,
  getBossEncounter,
  getBossRoomEncounter,
  dismissRoomInteraction,
  moveCards,
  getRitualPayers,
  getTomeReaders,
  resolveRoomInteraction,
  reachBoss,
  resumeRun,
  toggleCard,
  useExplorationConsumable,
} from "../../game/run/run";
import type { RoomInteractionAction } from "../../game/run/run";
import { getMemberCards } from "../../game/engine/accessories";
import { t } from "../../i18n";

function recordDeckCards(party: readonly CharacterState[]) {
  recordCards(party.flatMap((member) => [...getMemberCards(member).map((card) => card.definitionId), ...(member.companion ? [COMPANIONS[member.companion].card] : [])]));
}

/** Los enemigos se descubren al encontrarlos, también los invocados y el jefe cuando irrumpe. */
function recordCombatDiscoveries(party: readonly CharacterState[], enemies: readonly EnemyState[]) {
  recordDeckCards(party);
  recordEncounters(enemies.map((enemy) => enemy.definitionId).filter((id) => BESTIARY_ENEMY_IDS.includes(id)));
}

interface ExplorationScreenProps {
  initialDifficulty: Difficulty;
  /** null: semilla aleatoria. */
  initialSeed?: number | null;
  /** Escenario de depuración con el que empieza la partida. */
  scenario?: DebugScenario | null;
  /** Partida guardada que se continúa; sustituye a la dificultad, la semilla y el escenario. */
  savedRun?: RunState;
  /** Tiempo ya jugado de la partida guardada. */
  savedPlayedMs?: number;
  /** false: partida de prueba, que no se guarda ni se registra. */
  autosave?: boolean;
  onReturnToTitle: () => void;
}

export function ExplorationScreen({ initialDifficulty, initialSeed = null, scenario = null, savedRun, savedPlayedMs = 0, autosave = true, onReturnToTitle }: ExplorationScreenProps) {
  const [run, setRun] = useState<RunState>(() => {
    if (savedRun) return resumeRun(savedRun);
    const created = { ...createInitialRun(initialSeed ?? undefined), difficulty: initialDifficulty };
    return scenario ? applyScenario(created, scenario) : created;
  });
  const { devMode } = useSettings();
  const [openRoomModalId, setOpenRoomModalId] = useState<string | null>(run.pendingRoomInteraction?.roomId ?? null);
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
  const statusTransitions = useStatusTransitions(run.party, { paused: run.status !== "exploring" });
  const currentRoom = getRoom(run, run.currentRoomId);
  const modalRoom = getRoom(run, openRoomModalId);
  const recruitment = run.pendingRoomInteraction?.kind === "recruitment" ? run.pendingRoomInteraction : null;
  const availableIds = new Set(getAvailableRoomIds(run));
  const activeFloorIndex = currentRoom?.floor ?? 0;
  // El desgaste es igual en todas las salas: se explica una vez, en la primera sala sin combate.
  const explainWear = run.visitedRoomIds.filter((id) => !isCombatEvent(getRoom(run, id)!.event)).length === 1;
  const ambushed = run.status === "boss_ambush";
  const isBossFight = run.status === "boss_combat" || ambushed;
  const isCombatStatus = run.status === "combat" || isBossFight;
  const finished = run.status === "defeat" || run.status === "victory";
  const encounter = isBossFight ? { enemies: ambushed ? getBossEncounter() : getBossRoomEncounter(), nextSeed: run.seed }
    : currentRoom && run.status === "combat" ? getRoomEncounter(currentRoom.event, currentRoom.floor, run.seed) : null;
  // Las Escaleras ya muestran los colores del piso al que bajan.
  const activeRegion = run.dungeon.floors[currentRoom?.type === "stairs" ? activeFloorIndex + 1 : activeFloorIndex].region;
  const emptyPartySlots = Math.max(0, MAX_PARTY_SIZE - run.party.length);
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

  const recorded = useRef(false);
  const getPlayedMs = usePlayTime(savedPlayedMs, (playedMs) => { if (autosave) savePlayTime(playedMs); });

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

  // Esc cierra el mapa y el inventario; en las salas abre los ajustes (GameMenu), para no perder el evento sin querer.
  useEscape(() => {
    setMapOverviewOpen(false);
    setInventoryOpen(false);
  }, mapOverviewOpen || inventoryOpen);

  useEffect(() => {
    if (autosave) saveRun(run, getPlayedMs());
  }, [autosave, run]);

  // Toda carta que el grupo lleva encima queda descubierta en la colección.
  useEffect(() => {
    recordCards(run.inventory.map((card) => card.definitionId));
    recordDeckCards(run.party);
  }, [run.inventory, run.party]);

  // Una sola vez por partida: al terminar no queda nada guardado que permita repetir el final.
  useEffect(() => {
    if (!autosave || !finished || recorded.current) return;
    recorded.current = true;
    recordResult(summarizeRun(run), getPlayedMs());
  }, [autosave, finished, run]);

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
    // Una sala con variantes (la Armería) solo sabe si hay combate después de entrar.
    showEnteredRoom(enterRoom(run, roomId));
  }

  function showEnteredRoom(next: RunState) {
    setSelectedConsumableId(null);
    setRoomInteractionMessage("");
    setRun(next);
    setOpenRoomModalId(next.status === "exploring" ? next.currentRoomId : null);
  }

  function onCombatFinished(result: "victory" | "defeat", party: CharacterState[], seed: number, roundsCompleted: number, bossDefeated: boolean, enemies: EnemyState[]) {
    setRun((current) => finishRoomCombat(current, result, party, seed, roundsCompleted, bossDefeated, enemies.filter((enemy) => !enemy.defeated).map((enemy) => enemy.definitionId)));
    // Solo las partidas reales descubren y cuentan entradas del bestiario.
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

  function abandon() {
    setOpenRoomModalId(null);
    setMapOverviewOpen(false);
    setInventoryOpen(false);
    setRun((current) => abandonRun(current));
  }

  function interactWithRoom(action: RoomInteractionAction) {
    const result = resolveRoomInteraction(run, action);
    setRun(result.run);
    // Un diálogo deja la sala abierta para mostrar la respuesta del personaje hasta volver al mapa.
    const closes = result.succeeded && !result.run.pendingRoomInteraction;
    setRoomInteractionMessage(closes ? "" : result.message);
    if (closes) setOpenRoomModalId(null);
  }

  /** El altar se cierra solo, cuando termina de arder la última carta. */
  function sacrificeCards(cardIds: string[]) {
    setRun(cardIds.reduce((current, cardId) => resolveRoomInteraction(current, { kind: "sacrifice", cardId }).run, run));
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
      <GameMenu onAbandon={finished ? undefined : abandon} onSaveAndExit={finished || !autosave ? undefined : onReturnToTitle} inCombat={isCombatStatus} />
      {devMode && !isCombatStatus && !finished && <DebugPanel run={run} onChange={(next) => setRun(markDebugUsed(next))} onEnterRoom={(next) => showEnteredRoom(markDebugUsed(next))} />}
      {!isCombatStatus && <section className="intro-panel exploration-intro">
        <div>
          <h1>{run.status === "defeat" ? t.exploration.defeat : run.status === "victory" ? t.exploration.victory : currentRoom ? getRoomTypeName(currentRoom.type) : t.exploration.chooseStart}</h1>
        </div>
        {!finished && currentRoom && <span className="route-hint">{currentRoom.type === "stairs" ? t.exploration.stairsHint(activeFloorIndex + 2) : t.exploration.layerProgress(currentRoom.layer + 1, run.dungeon.floors[activeFloorIndex].layers.length)}</span>}
      </section>}

      {isCombatStatus && currentRoom && encounter && (
        <div className="combat-embedded">
          <CombatScreen
            key={`${currentRoom.id}-${run.roomsEntered}-${run.status}`}
            roomTitle={isBossFight ? t.enemies.pursuerBoss : `${t.exploration.floor(currentRoom.floor + 1)} · ${getRoomTypeName(currentRoom.type)}`}
            party={run.party}
            enemies={encounter.enemies}
            seed={encounter.nextSeed}
            pursuitRounds={run.bossPursuitRounds}
            pursuitLimit={getBossRoundLimit(run.difficulty)}
            pursuitBoss={getBossEncounter()[0]}
            enemyHealthMultiplier={getEnemyHealthMultiplier(run.difficulty)}
            isBossFight={isBossFight}
            ambushed={ambushed}
            inventoryCount={run.inventory.length}
            onLootToInventory={storeCombatLoot}
            onChange={recordCombatDiscoveries}
            onFinish={onCombatFinished}
            onDebugUsed={() => setRun(markDebugUsed)}
          />
        </div>
      )}

      {!isCombatStatus && (
        <div className="exploration-board">
          {finished && <ScorePanel run={run} restarting={restarting} onRestart={restartDescent} />}
          {!finished && <section className="panel route-panel">
            <div className="panel-heading route-panel-heading">
              <FloorProgress run={run} activeFloorIndex={activeFloorIndex} />
              <div className="route-tools">
                <button className="map-open-button" onClick={() => setShowNextRoomContent((show) => !show)}>{showNextRoomContent ? t.exploration.hideContents : t.exploration.showContents}</button>
                <button className="map-open-button" onClick={() => setMapOverviewOpen(true)}>{t.exploration.map}</button>
                <button className="map-open-button" onClick={() => setInventoryOpen(true)}>{t.common.inventory}</button>
              </div>
            </div>
            <LocalRouteChoices run={run} availableIds={availableIds} showContent={showNextRoomContent} onChooseRoom={chooseRoom} onReachBoss={() => setRun((current) => reachBoss(current))} />
          </section>}

          <aside className="panel party-travel-panel" aria-label={t.common.party}>
            {run.fledCount > 0 && !finished && <p className="fled-count">{t.exploration.fledCount(run.fledCount)}</p>}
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

          {!finished && <LookBack bossId={getBossEncounter()[0].definitionId} steps={run.bossPursuitRounds} limit={getBossRoundLimit(run.difficulty)} covered={openRoomModalId !== null} />}

          {!finished && explorationConsumables.length > 0 && <section className="panel hand-panel combat-hand exploration-consumable-hand" aria-label={t.exploration.provisions}>
            <div className="exploration-hand-heading"><h3>{t.exploration.provisions}</h3><p>{selectedConsumableId ? t.exploration.chooseTarget : t.exploration.selectCardAndTarget}</p></div>
            {roomInteractionMessage && <p className="room-interaction-message">{roomInteractionMessage}</p>}
            <div className="hand-card-lane exploration-hand-lane" ref={handLaneRef}>
              <div className={`cards-row playable-cards ${shouldOverlapCards ? "hand-overlap" : ""}`} style={{ gap: shouldOverlapCards ? 0 : normalCardGap }}>
                {explorationConsumables.map((card, index) => <button key={card.instanceId} type="button" className={`card-preview playable-card exploration-consumable-card ${selectedConsumableId === card.instanceId ? "selected" : ""}`} style={{ marginLeft: index > 0 && shouldOverlapCards ? -cardOverlap : undefined }} draggable onClick={() => { setSelectedConsumableId((selected) => selected === card.instanceId ? null : card.instanceId); setRoomInteractionMessage(""); }} onDragStart={(event) => { event.dataTransfer.setData("text/plain", card.instanceId); event.dataTransfer.effectAllowed = "move"; setDraggingConsumableId(card.instanceId); setSelectedConsumableId(card.instanceId); }} onDragEnd={() => { setDraggingConsumableId(null); setDraggingOverPartyId(null); }} aria-pressed={selectedConsumableId === card.instanceId}><GameCardFace card={card} /></button>)}
              </div>
            </div>
          </section>}
        </div>
      )}

      {openRoomModalId && modalRoom?.event === "altar" && <AltarModal
        run={run}
        description={getRoomDescription(modalRoom)}
        notice={explainWear ? t.exploration.resourcesWear : null}
        onSacrifice={sacrificeCards}
        onClose={closeRoomModal}
      />}

      {openRoomModalId && recruitment && <RecruitmentModal
        key={recruitment.roomId}
        run={run}
        interaction={recruitment}
        notice={explainWear ? t.exploration.resourcesWear : null}
        message={roomInteractionMessage}
        onAction={interactWithRoom}
        onClose={closeRoomModal}
      />}

      {openRoomModalId && modalRoom && modalRoom.event !== "altar" && !recruitment && (
        <div className="room-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) closeRoomModal(); }}>
          <section className="room-modal" role="dialog" aria-modal="true" aria-labelledby="room-modal-title">
            <button className="room-modal-close" aria-label={t.common.close} onClick={closeRoomModal}>×</button>
            <RoomArt type={modalRoom.type} icon={EVENT_DEFINITIONS[modalRoom.event].icon} className="room-modal-art" />
            <div className="room-modal-copy">
              <h2 id="room-modal-title">{getRoomTypeName(modalRoom.type)}</h2>
              <p>{run.pendingRoomInteraction?.kind === "empty" && isRecruitEvent(modalRoom.event) ? t.exploration.recruitment.nobody : getRoomDescription(modalRoom)}</p>
              {explainWear && <p className="decay-note">{t.exploration.resourcesWear}</p>}
              <RoomInteractionPanel run={run} onAction={interactWithRoom} />
              {roomInteractionMessage && <p className="room-interaction-message">{roomInteractionMessage}</p>}
              {run.pendingRoomInteraction?.kind !== "whispers" && <button className="modal-continue-button" onClick={closeRoomModal}>{t.exploration.roomBackToMap}</button>}
            </div>
          </section>
        </div>
      )}

      {mapOverviewOpen && (
        <div className="map-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setMapOverviewOpen(false); }}>
          <section className="map-modal" role="dialog" aria-modal="true" aria-labelledby="map-modal-title">
            <div className="map-modal-heading"><h2 id="map-modal-title">{t.exploration.mapOverview}</h2><button className="room-modal-close" aria-label={t.common.close} onClick={() => setMapOverviewOpen(false)}>×</button></div>
            {devMode && <div className="map-debug-controls"><button className="map-open-button" onClick={() => setRevealAllMapRooms((show) => !show)}>{revealAllMapRooms ? t.exploration.hideRooms : t.exploration.showRooms}</button></div>}
            <DungeonOverviewMap run={run} revealAllRooms={revealAllMapRooms} />
          </section>
        </div>
      )}

      {inventoryOpen && <InventoryModal run={run} onMove={(cardIds, destinationId) => setRun((current) => moveCards(current, cardIds, destinationId))} onToggle={(characterId, cardId) => setRun((current) => toggleCard(current, characterId, cardId))} onClose={() => setInventoryOpen(false)} />}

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
      <h2 id="score-title">{texts.title}</h2>
      <ol className="score-operation">
        {score.terms.map((term, index) => <li key={term.id}><span className="score-operator">{index === 0 ? "" : "+"}</span><span>{texts.terms[term.id]}</span><span className="score-detail">{term.points === 1 ? "" : `${term.count} × ${term.points}`}</span><strong>{term.value}</strong></li>)}
        <li className="score-subtotal"><span className="score-operator">=</span><span>{texts.subtotal}</span><span /><strong>{score.subtotal}</strong></li>
        <li><span className="score-operator">×</span><span>{texts.difficulty(t.exploration[run.difficulty])}</span><span /><strong>{multiplier}</strong></li>
        <li className="score-total"><span className="score-operator">=</span><span>{texts.final}</span><span /><strong>{score.total}</strong></li>
      </ol>
      {run.defeat && <p className="score-stats">{describeDefeat(run.defeat)}</p>}
      <p className="score-stats">{texts.stats(run.deathCount, run.fledCount, room ? texts.depth(room.floor + 1, room.type === "stairs" ? null : room.layer + 1) : texts.entrance, run.dungeon.seed)}</p>
      <button className="restart-button new-run-button" disabled={restarting} onClick={onRestart}>{t.exploration.returnToTitle}</button>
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
    return <div className="room-interaction-options"><div className="pantry-reward-list">{[...rewards].map(([itemId, quantity]) => <span key={itemId}><strong>×{quantity}</strong> {getCardDefinition(itemId).name}</span>)}</div><button onClick={() => onAction({ kind: "claim_food" })}><strong>{t.exploration.roomContents.collectProvisions}</strong></button></div>;
  }
  if (interaction.kind === "whispers") {
    return <div className="room-interaction-options"><p>{t.exploration.roomContents.whisperDetails}</p>{run.party.filter((character) => character.alive && character.sanity.current > 0).map((character) => <button key={character.id} onClick={() => onAction({ kind: "whisper", characterId: character.id })}><strong>{character.name}</strong><small>{t.exploration.roomContents.sanity(character.sanity.current)}</small></button>)}<button className="room-option-secondary" onClick={() => onAction({ kind: "ignore" })}>{t.exploration.roomContents.ignoreWhispers}</button></div>;
  }
  if (interaction.kind === "ritual") return <RitualPanel run={run} choices={interaction.choices} onAction={onAction} />;
  if (interaction.kind === "tome") {
    const { itemId } = interaction;
    const readers = getTomeReaders(run);
    return <div className="room-interaction-options"><p><strong>{getCardDefinition(itemId).name}{getFoundCopies(itemId) > 1 && ` ×${getFoundCopies(itemId)}`}:</strong> {getCardDefinition(itemId).description}</p><p>{readers.length > 0 ? t.exploration.roomContents.tomeDetails : t.runMessages.tomeNeedsSanity}</p>{readers.map((member) => <button key={member.id} onClick={() => onAction({ kind: "read_tome", characterId: member.id })}><strong>{member.name}</strong><small>{t.exploration.roomContents.sanity(member.sanity.current, TUNING.tome.sanityCost)}</small></button>)}</div>;
  }
  if (interaction.kind === "item") {
    const { itemId } = interaction;
    return <div className="room-interaction-options"><button onClick={() => onAction({ kind: "claim", itemId })}><strong>{getCardDefinition(itemId).name}{getFoundCopies(itemId) > 1 && ` ×${getFoundCopies(itemId)}`}</strong><small>{getCardDefinition(itemId).description}</small></button></div>;
  }
  return null;
}

/** Círculo ritual: se elige quién paga la cordura y después el hechizo. */
function RitualPanel({ run, choices, onAction }: { run: RunState; choices: string[]; onAction: (action: RoomInteractionAction) => void }) {
  const payers = getRitualPayers(run);
  const [chosenId, setChosenId] = useState<string | null>(null);
  const payer = payers.find((member) => member.id === chosenId) ?? payers[0];
  const cost = TUNING.ritual.sanityCost;
  return (
    <div className="room-interaction-options">
      <p>{payer ? t.exploration.roomContents.ritualDetails(cost) : t.runMessages.ritualNeedsSanity(cost)}</p>
      {payers.map((member) => <button key={member.id} className="ritual-payer" aria-pressed={member.id === payer.id} onClick={() => setChosenId(member.id)}><strong>{member.name}</strong><small>{t.exploration.roomContents.sanity(member.sanity.current, cost)}</small></button>)}
      {payer && <p>{t.exploration.roomContents.ritualChoose}</p>}
      {choices.map((itemId) => <button key={itemId} disabled={!payer} onClick={() => onAction({ kind: "ritual", itemId, characterId: payer.id })}><strong>{getCardDefinition(itemId).name}{getFoundCopies(itemId) > 1 && ` ×${getFoundCopies(itemId)}`}</strong><small>{getCardDefinition(itemId).description}</small></button>)}
    </div>
  );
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
        {columns.map((column, columnIndex) => <div className="overview-map-label" key={column.id} style={{ left: startX + columnIndex * layerGap, top: 12 }}>{column.kind !== "layer" ? "" : t.exploration.floorLayer(column.floor + 1, column.layer + 1)}</div>)}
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

/** La sala presenta a un personaje, al entrar o tras su combate. */
function isRecruitEvent(event: RoomNode["event"]): boolean {
  return getEventEffect(combatReward(event) ?? event).kind === "recruit";
}

/** Evento que deja en la sala vencer su combate, si lo hay. */
function combatReward(event: RoomNode["event"]) {
  const effect = getEventEffect(event);
  return effect.kind === "combat" ? effect.reward : undefined;
}

