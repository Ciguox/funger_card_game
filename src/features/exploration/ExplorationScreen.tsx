import { useEffect, useRef, useState } from "react";
import { CombatScreen } from "../combat/CombatScreen";
import { EmptyPartySlot, PartyCharacterCard } from "../../components/PartyCharacterCard";
import { InventoryModal } from "../inventory/InventoryModal";
import { getCardDefinition } from "../../game/content/cards";
import { canRestoreCharacter } from "../../game/engine/combat";
import { GameCardFace } from "../../components/GameCardFace";
import { MAX_INVENTORY_SIZE } from "../../game/content/items";
import { getRoomIcon, getRoomTypeName } from "../../game/generation/map";
import type { CardInstance, CharacterState, RoomNode, RunState } from "../../game/model/types";
import {
  createInitialRun,
  enterRoom,
  finishRoomCombat,
  getAvailableRoomIds,
  getBossRoundLimit,
  getRecruitmentCandidates,
  getRecruitmentCost,
  getRoom,
  getRoomDescription,
  getRoomEncounter,
  getExplorationConsumables,
  getBossEncounter,
  dismissRoomInteraction,
  moveCards,
  resolveRoomInteraction,
  reachBoss,
  roomNeedsCombat,
  setRunDifficulty,
  useExplorationConsumable,
} from "../../game/run/run";
import type { Difficulty } from "../../game/model/types";
import type { RoomInteractionAction } from "../../game/run/run";

export function ExplorationScreen() {
  const [run, setRun] = useState<RunState>(() => createInitialRun());
  const [openRoomModalId, setOpenRoomModalId] = useState<string | null>(null);
  const [mapOverviewOpen, setMapOverviewOpen] = useState(false);
  const [showNextRoomContent, setShowNextRoomContent] = useState(true);
  const [revealAllMapRooms, setRevealAllMapRooms] = useState(false);
  const [inventoryOpen, setInventoryOpen] = useState(false);
  const [roomInteractionMessage, setRoomInteractionMessage] = useState("");
  const [selectedConsumableId, setSelectedConsumableId] = useState<string | null>(null);
  const [draggingConsumableId, setDraggingConsumableId] = useState<string | null>(null);
  const [draggingOverPartyId, setDraggingOverPartyId] = useState<string | null>(null);
  const handLaneRef = useRef<HTMLDivElement>(null);
  const [handLaneWidth, setHandLaneWidth] = useState(0);
  const [compactHand, setCompactHand] = useState(false);
  const currentRoom = getRoom(run, run.currentRoomId);
  const modalRoom = getRoom(run, openRoomModalId);
  const availableIds = new Set(getAvailableRoomIds(run));
  const activeFloorIndex = currentRoom?.floor ?? 0;
  const shouldDecay = run.roomsEntered > 0 && run.roomsEntered % 2 === 0;
  const isCombatStatus = run.status === "combat" || run.status === "boss_combat";
  const isBossFight = run.status === "boss_combat";
  const encounter = isBossFight ? { enemies: getBossEncounter(), nextSeed: run.seed }
    : currentRoom && run.status === "combat" ? getRoomEncounter(currentRoom.type, currentRoom.floor, run.seed) : null;
  const emptyPartySlots = Math.max(0, 4 - run.party.length);
  const explorationConsumables = getExplorationConsumables(run);
  const selectedConsumable = explorationConsumables.find((card) => card.instanceId === selectedConsumableId) ?? null;
  const draggingConsumable = explorationConsumables.find((card) => card.instanceId === draggingConsumableId) ?? null;
  const selectedConsumableDefinition = selectedConsumable ? getCardDefinition(selectedConsumable.definitionId) : null;
  const draggingConsumableDefinition = draggingConsumable ? getCardDefinition(draggingConsumable.definitionId) : null;
  const cardWidth = compactHand ? 140 : 180;
  const normalCardGap = 10;
  const naturalHandWidth = explorationConsumables.length * cardWidth + Math.max(0, explorationConsumables.length - 1) * normalCardGap;
  const shouldOverlapCards = explorationConsumables.length > 1 && handLaneWidth > 0 && naturalHandWidth > handLaneWidth;
  const cardStep = shouldOverlapCards ? Math.max(12, (handLaneWidth - cardWidth) / (explorationConsumables.length - 1)) : cardWidth;
  const cardOverlap = Math.max(0, cardWidth - cardStep);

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
    setRun((current) => enterRoom(current, roomId));
    setOpenRoomModalId(roomNeedsCombat(room.type) ? null : roomId);
  }

  function onCombatFinished(result: "victory" | "defeat", party: CharacterState[], seed: number, roundsCompleted: number, bossDefeated: boolean) {
    setRun((current) => finishRoomCombat(current, result, party, seed, roundsCompleted, bossDefeated));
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
    setRoomInteractionMessage(result.succeeded ? "" : result.message);
    if (result.succeeded) setOpenRoomModalId(null);
  }

  function useSelectedConsumable(characterId: string, cardId = selectedConsumableId) {
    if (!cardId) return;
    const result = useExplorationConsumable(run, cardId, characterId);
    if (result.succeeded) setSelectedConsumableId(null);
    setRoomInteractionMessage(result.succeeded ? "" : result.message);
    setRun(result.run);
  }

  function canReceiveSelectedConsumable(character: CharacterState, definition = selectedConsumableDefinition) {
    return Boolean(character.alive && definition?.kind === "restore" && canRestoreCharacter(character, definition));
  }

  function newRun() {
    setRun(createInitialRun((Date.now() >>> 0) || 1));
    setOpenRoomModalId(null);
    setMapOverviewOpen(false);
    setInventoryOpen(false);
  }

  return (
    <main className="app-shell exploration-screen">
      {!isCombatStatus && <section className="intro-panel exploration-intro">
        <div>
          <p className="eyebrow">Mazmorra · {run.dungeon.floors.length} pisos</p>
          <h1>{run.status === "defeat" ? "La expedición termina aquí." : run.status === "victory" ? "Has derrotado al jefe." : currentRoom ? `Piso ${currentRoom.floor + 1} · ${getRoomTypeName(currentRoom.type)}` : "Elige por dónde empezar."}</h1>
        </div>
        <div className="round-card exploration-count" title="Salas visitadas" aria-label={`Salas visitadas: ${run.roomsEntered}`}>
          <strong>{run.roomsEntered.toString().padStart(2, "0")}</strong>
        </div>
      </section>}

      {isCombatStatus && currentRoom && encounter && (
        <div className="combat-embedded">
          <CombatScreen
            key={`${currentRoom.id}-${run.roomsEntered}`}
            roomTitle={isBossFight ? "Jefe perseguidor" : `Piso ${currentRoom.floor + 1} · ${roomCardType(currentRoom.type)}`}
            roomsVisited={run.roomsEntered}
            party={run.party}
            enemies={encounter.enemies}
            seed={encounter.nextSeed}
            pursuitRounds={run.bossPursuitRounds}
            pursuitLimit={getBossRoundLimit(run.difficulty)}
            isBossFight={isBossFight}
            inventoryCount={run.inventory.length}
            onLootToInventory={storeCombatLoot}
            onFinish={onCombatFinished}
          />
        </div>
      )}

      {!isCombatStatus && (
        <div className="exploration-board">
          <section className="panel route-panel">
            <div className="panel-heading route-panel-heading">
              <div><span className="eyebrow">Mapa de rutas</span><h2>{currentRoom?.type === "stairs" ? `Piso ${activeFloorIndex + 1} → Piso ${activeFloorIndex + 2}` : currentRoom ? `Piso ${activeFloorIndex + 1}` : "Entrada · Piso 1"}</h2></div>
              <div className="route-tools">
                {!run.roomsEntered && <label className="difficulty-choice">Dificultad<select value={run.difficulty} onChange={(event) => setRun((current) => setRunDifficulty(current, event.target.value as Difficulty))}><option value="easy">Fácil</option><option value="medium">Media</option><option value="hard">Difícil</option></select></label>}
                <span className="route-hint">{currentRoom?.type === "stairs" ? "Escaleras · acceso al siguiente piso" : currentRoom ? `Capa ${currentRoom.layer + 1} de ${run.dungeon.floors[activeFloorIndex].layers.length}` : "Selecciona una sala conectada"}</span>
                <button className="map-open-button" onClick={() => setShowNextRoomContent((show) => !show)}>{showNextRoomContent ? "Ocultar contenido" : "Mostrar contenido"}</button>
                <button className="map-open-button" onClick={() => setMapOverviewOpen(true)}>Mapa</button>
                <button className="map-open-button" onClick={() => setInventoryOpen(true)}>Inventario</button>
              </div>
            </div>
            <FloorProgress run={run} activeFloorIndex={activeFloorIndex} />
            <LocalRouteChoices run={run} availableIds={availableIds} showContent={showNextRoomContent} onChooseRoom={chooseRoom} onReachBoss={() => setRun((current) => reachBoss(current))} />
          </section>

          <aside className="panel party-travel-panel">
            <div className="panel-heading party-travel-heading">
              <div><span className="eyebrow">Party</span><h2>{run.party.filter((member) => member.alive).length} con vida{run.fledCount > 0 && <small className="fled-count"> · {run.fledCount} huyeron</small>}</h2></div>
            </div>
            <div className="party-travel-list">
              {run.party.map((character) => {
                const selectedTarget = canReceiveSelectedConsumable(character);
                const draggingTarget = canReceiveSelectedConsumable(character, draggingConsumableDefinition);
                return <PartyCharacterCard
                  key={character.id}
                  character={character}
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
            {run.status === "defeat" && <button className="restart-button new-run-button" onClick={newRun}>Empezar otra expedición</button>}
            {run.status === "victory" && <button className="restart-button new-run-button" onClick={newRun}>Empezar otra expedición</button>}
          </aside>

          {explorationConsumables.length > 0 && <section className="panel hand-panel combat-hand exploration-consumable-hand" aria-label="Consumibles disponibles">
            <div className="exploration-hand-heading"><div><span className="eyebrow">Provisiones</span><h3>Mano de consumibles</h3></div><p>{selectedConsumableId ? "Elige un integrante resaltado o arrastra la carta hasta él." : "Selecciona una carta y después un integrante."}</p></div>
            {roomInteractionMessage && <p className="room-interaction-message">{roomInteractionMessage}</p>}
            <div className="hand-card-lane exploration-hand-lane" ref={handLaneRef}>
              <div className={`cards-row playable-cards ${shouldOverlapCards ? "hand-overlap" : ""}`} style={{ gap: shouldOverlapCards ? 0 : normalCardGap }}>
                {explorationConsumables.map((card, index) => <button key={card.instanceId} type="button" className={`card-preview playable-card exploration-consumable-card ${selectedConsumableId === card.instanceId ? "selected" : ""}`} style={{ marginLeft: index > 0 && shouldOverlapCards ? -cardOverlap : undefined }} draggable onClick={() => { setSelectedConsumableId((selected) => selected === card.instanceId ? null : card.instanceId); setRoomInteractionMessage(""); }} onDragStart={(event) => { event.dataTransfer.setData("text/plain", card.instanceId); event.dataTransfer.effectAllowed = "move"; setDraggingConsumableId(card.instanceId); setSelectedConsumableId(card.instanceId); }} onDragEnd={() => { setDraggingConsumableId(null); setDraggingOverPartyId(null); }} aria-pressed={selectedConsumableId === card.instanceId}><GameCardFace card={card} ownerName="Inventario" /></button>)}
              </div>
            </div>
          </section>}
        </div>
      )}

      {openRoomModalId && modalRoom && (
        <div className="room-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) closeRoomModal(); }}>
          <section className="room-modal" role="dialog" aria-modal="true" aria-labelledby="room-modal-title">
            <button className="room-modal-close" aria-label="Cerrar sala" onClick={closeRoomModal}>×</button>
            <div className="room-modal-art">{getRoomIcon(modalRoom.type)}</div>
            <div className="room-modal-copy">
              <span className="eyebrow">Piso {modalRoom.floor + 1} · Capa {modalRoom.layer + 1} · Sala {modalRoom.position + 1}</span>
              <h2 id="room-modal-title">{getRoomTypeName(modalRoom.type)}</h2>
              <p>{getRoomDescription(modalRoom.type)}</p>
              {modalRoom.type === "recruitment" && <p className="recruitment-cost-note">Requisito de este piso: {getRecruitmentCost(modalRoom.floor)} puntos de hambre o cordura.</p>}
              {shouldDecay && <p className="decay-note">Por el desgaste de cada dos salas, cada integrante vivo pierde 1 de hambre y 1 de cordura.</p>}
              <RoomInteractionPanel run={run} onAction={interactWithRoom} />
              {roomInteractionMessage && <p className="room-interaction-message">{roomInteractionMessage}</p>}
              <button className="modal-continue-button" onClick={closeRoomModal}>Volver al mapa</button>
            </div>
          </section>
        </div>
      )}

      {mapOverviewOpen && (
        <div className="map-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setMapOverviewOpen(false); }}>
          <section className="map-modal" role="dialog" aria-modal="true" aria-labelledby="map-modal-title">
            <div className="map-modal-heading"><div><span className="eyebrow">Recorrido de la mazmorra</span><h2 id="map-modal-title">Mapa general</h2></div><button className="room-modal-close" aria-label="Cerrar mapa" onClick={() => setMapOverviewOpen(false)}>×</button></div>
            <div className="map-debug-controls"><button className="map-open-button" onClick={() => setRevealAllMapRooms((show) => !show)}>{revealAllMapRooms ? "Ocultar salas" : "Mostrar salas"}</button></div>
            <DungeonOverviewMap run={run} revealAllRooms={revealAllMapRooms} />
          </section>
        </div>
      )}

      {inventoryOpen && <InventoryModal run={run} onMove={(cardIds, destinationId) => setRun((current) => moveCards(current, cardIds, destinationId))} onClose={() => setInventoryOpen(false)} />}

    </main>
  );
}

function FloorProgress({ run, activeFloorIndex }: { run: RunState; activeFloorIndex: number }) {
  return (
    <div className="floor-progress" aria-label="Progreso por pisos">
      {run.dungeon.floors.map((floor) => {
        const status = floor.index < activeFloorIndex ? "cleared" : floor.index === activeFloorIndex ? "active" : "future";
        return <div key={floor.index} className={`floor-chip ${status}`}><span>{status === "cleared" ? "✓" : String(floor.index + 1).padStart(2, "0")}</span><small>Piso {floor.index + 1}</small></div>;
      })}
      <span className="floor-progress-line" />
    </div>
  );
}

function RoomInteractionPanel({ run, onAction }: { run: RunState; onAction: (action: RoomInteractionAction) => void }) {
  const interaction = run.pendingRoomInteraction;
  if (!interaction) return null;

  if (interaction.kind === "pantry") {
    const rewards = new Map<string, number>();
    for (const itemId of interaction.choices) rewards.set(itemId, (rewards.get(itemId) ?? 0) + 1);
    return <div className="room-interaction-options"><h3>Provisiones encontradas</h3><div className="pantry-reward-list">{[...rewards].map(([itemId, quantity]) => <span key={itemId}><strong>×{quantity}</strong> {getCardDefinition(itemId).name}</span>)}</div><button onClick={() => onAction({ kind: "claim_pantry" })}><strong>Recoger provisiones · {interaction.choices.length}</strong><small>La selección se guarda en el inventario general.</small></button></div>;
  }
  if (interaction.kind === "dagger") {
    return <div className="room-interaction-options"><h3>Objeto encontrado</h3><button onClick={() => onAction({ kind: "claim", itemId: "dagger" })}><strong>Daga</strong><small>Ataque consumible de 5 de daño.</small></button></div>;
  }
  if (interaction.kind === "recruitment") {
    const candidates = getRecruitmentCandidates(run);
    if (run.party.length >= 4) return <div className="room-interaction-options"><h3>Party completa</h3><p>No hay espacio para otro aliado.</p></div>;
    return <div className="room-interaction-options"><h3>Reclutamiento</h3><p>Entrega un consumible equipado por cualquier integrante o guardado en el inventario. Requisito: {getRecruitmentCost(getRoom(run, interaction.roomId)?.floor ?? 0)} puntos.</p>{candidates.length === 0 ? <p>No tienes un consumible adecuado.</p> : candidates.map((card) => { const ownerName = run.party.find((member) => member.id === card.ownerId)?.name ?? "Inventario"; return <button key={card.instanceId} onClick={() => onAction({ kind: "recruit", inventoryCardId: card.instanceId })}><strong>Entregar {getCardDefinition(card.definitionId).name} · {ownerName}</strong><small>{getCardDefinition(card.definitionId).description}</small></button>; })}</div>;
  }
  if (interaction.kind === "whispers") {
    return <div className="room-interaction-options"><h3>Susurros</h3><p>Un integrante puede gastar 1 de cordura para revelar la siguiente capa.</p>{run.party.filter((character) => character.alive && character.sanity.current > 0).map((character) => <button key={character.id} onClick={() => onAction({ kind: "whisper", characterId: character.id })}><strong>{character.name}</strong><small>Cordura: {character.sanity.current} → {character.sanity.current - 1}</small></button>)}<button className="room-option-secondary" onClick={() => onAction({ kind: "ignore" })}>Ignorar los susurros</button></div>;
  }
  if (interaction.kind === "stash") {
    return <div className="room-interaction-options"><h3>Alijo abandonado</h3><p>Elige un consumible para guardar.</p>{interaction.choices.map((itemId, index) => <button key={`${itemId}-${index}`} onClick={() => onAction({ kind: "claim", itemId })}><strong>{getCardDefinition(itemId).name}</strong><small>{getCardDefinition(itemId).description}</small></button>)}</div>;
  }
  return null;
}

function LocalRouteChoices({ run, availableIds, showContent, onChooseRoom, onReachBoss }: { run: RunState; availableIds: Set<string>; showContent: boolean; onChooseRoom: (roomId: string) => void; onReachBoss: () => void }) {
  const currentRoom = getRoom(run, run.currentRoomId);
  const availableRooms = [...availableIds].map((id) => getRoom(run, id)).filter((room): room is RoomNode => room !== null);
  const atFinalExit = Boolean(currentRoom && currentRoom.floor === run.dungeon.floors.length - 1 && currentRoom.layer === run.dungeon.floors[currentRoom.floor].layers.length - 1 && run.completedRoomIds.includes(currentRoom.id));
  const bossAvailable = atFinalExit && run.status === "exploring";
  return (
    <div className="local-route">
      <div className="local-route-destinations">
        {availableRooms.map((room) => <button key={room.id} className="local-route-option" onClick={() => onChooseRoom(room.id)}><span className="map-node-icon">{roomCardIcon(room.type)}</span><span><small>Piso {room.floor + 1} · Capa {room.layer + 1}</small><strong>{roomCardType(room.type)}</strong>{showContent && <em>{roomCardContent(room.type)}</em>}</span><span className="option-chevron">›</span></button>)}
        {bossAvailable && <button className="local-route-option boss-route-option" onClick={onReachBoss}><span className="map-node-icon">👁️</span><span><small>Final de la mazmorra</small><strong>Jefe</strong></span><span className="option-chevron">›</span></button>}
        {availableRooms.length === 0 && !bossAvailable && <p className="no-route-options">No hay rutas disponibles.</p>}
      </div>
    </div>
  );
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
        <div className="overview-map-label" style={{ left: 42, top: 12 }}>Entrada</div>
        {columns.map((column, columnIndex) => <div className="overview-map-label" key={column.id} style={{ left: startX + columnIndex * layerGap, top: 12 }}>{column.kind === "stairs" ? "Escaleras" : column.kind === "ellipsis" ? "" : `Piso ${column.floor + 1} · Capa ${column.layer + 1}`}</div>)}
        <div className="overview-map-label" style={{ left: bossX, top: 12 }}>Jefe</div>
        <div className="overview-entrance" style={{ left: 42, top: entranceY }}>⬇️</div>
        {columns.flatMap((layer) => layer.rooms.map((room) => {
          const point = positions.get(room.id)!;
          const revealed = run.visitedRoomIds.includes(room.id) || run.revealedRoomIds.includes(room.id);
          const isCurrent = run.currentRoomId === room.id;
          const showContent = revealed || revealAllRooms;
          return <div key={room.id} className={`overview-room ${showContent ? "revealed" : "unrevealed"} ${isCurrent ? "overview-current" : ""}`} style={{ left: point.x, top: point.y }}><span>{showContent ? getRoomIcon(room.type) : "?"}</span><strong>{showContent ? roomShortName(room) : "???"}</strong>{isCurrent && <i className="current-pulse" />}</div>;
        }))}
        <div className="overview-ellipsis" style={{ left: ellipsisX, top: entranceY }}>...</div>
        <div className="overview-boss" style={{ left: bossX, top: entranceY }}><span>👁️</span><strong>Jefe</strong></div>
      </div>
    </div>
  );
}

function roomCardType(type: RoomNode["type"]): string {
  switch (type) {
    case "hall_combat":
    case "hall_empty": return "Pasillo";
    case "cell_combat":
    case "cell_dagger":
    case "recruitment": return "Celda";
    case "pantry": return "Despensa";
    case "stairs": return "Escaleras";
  }
}

function roomCardIcon(type: RoomNode["type"]): string {
  switch (type) {
    case "hall_combat":
    case "hall_empty": return getRoomIcon("hall_empty");
    case "cell_combat":
    case "cell_dagger":
    case "recruitment": return getRoomIcon("cell_combat");
    case "pantry": return getRoomIcon("pantry");
    case "stairs": return getRoomIcon("stairs");
  }
}

function roomCardContent(type: RoomNode["type"]): string {
  switch (type) {
    case "hall_combat":
    case "cell_combat": return "Combate";
    case "hall_empty": return "Vacío";
    case "pantry": return "Comida";
    case "cell_dagger": return "Daga";
    case "recruitment": return "Reclutamiento";
    case "stairs": return "Descenso";
  }
}

function roomShortName(room: RoomNode): string {
  switch (room.type) {
    case "hall_combat": return "Pasillo · combate";
    case "hall_empty": return "Pasillo vacío";
    case "pantry": return "Despensa";
    case "cell_combat": return "Celda · combate";
    case "cell_dagger": return "Celda · Daga";
    case "recruitment": return "Reclutamiento";
    case "stairs": return "Escaleras";
  }
}

