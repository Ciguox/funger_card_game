import { useEffect, useRef, useState } from "react";
import { getStatusEffects, SANITY_STATES } from "../game/engine/statusEffects";
import type { CardDefinition, CharacterState, StatusEffect, StatusEffectId } from "../game/model/types";
import { t } from "../i18n";

export const STATUS_ICONS: Record<StatusEffectId, string> = {
  bleed: "🩸", despair: "😞", madness: "🌀", panic: "😱", starving: "🍽️", bribe: "🃏", armor: "🛡", charges: "🛡", dodge: "👟", mind_armor: "🧠", clear_head: "🪖",
  confused: "💫", broken_bones: "🦴", poisoned: "🤢", gangrene: "🦠", blind: "🕶️", burned: "🔥", paralyzed: "⚡", hidden: "🌑", lure: "📣", counter: "🤺", stance: "🧱", aim: "🎯",
};

/** Estados sin acumulaciones: la insignia muestra solo el icono. */
const ICON_ONLY = new Set<StatusEffectId>(["starving", "confused", "broken_bones", "poisoned", "gangrene", "blind", "burned", "paralyzed", "hidden", "lure", "counter", "stance", "aim", "clear_head"]);
/** Las defensas cambian con cada golpe: se muestran, pero no se resaltan. */
const QUIET_EFFECTS = new Set<StatusEffectId>(["armor", "charges", "dodge", "mind_armor", "clear_head"]);
const SANITY_EFFECTS = new Set<StatusEffectId>(SANITY_STATES);
/** Duración de las animaciones de cambio y desvanecimiento; coincide con global.css. */
export const STATUS_ANIMATION_MS = 1200;

export function getStatusLabel(effect: StatusEffect, character: CharacterState): string {
  if (effect.id === "charges") {
    const percentage = character.defense.percentage;
    return `${percentage === 0.5 ? "½" : `${Math.round(percentage * 100)}%`}×${effect.value}`;
  }
  return ICON_ONLY.has(effect.id) ? STATUS_ICONS[effect.id] : `${STATUS_ICONS[effect.id]}${effect.value}`;
}

export function getStatusDescription(effect: StatusEffect, character: CharacterState): string {
  return t.statusEffects[effect.id].description(effect.value, Math.round(character.defense.percentage * 100));
}

/** Estados que resuelve una carta, con las acumulaciones que elimina ("all" = todas, null = no acumulable). */
export function getCardCures(definition: CardDefinition): { effect: StatusEffectId; stacks: number | "all" | null }[] {
  if (definition.kind !== "restore") return [];
  if (definition.cures) return [{ effect: definition.cures.effect, stacks: definition.cures.effect === "bleed" ? definition.cures.stacks ?? "all" : null }];
  if (definition.resource === "hunger") return [{ effect: "starving", stacks: null }];
  if (definition.resource === "sanity") return SANITY_STATES.map((effect) => ({ effect, stacks: null }));
  return [];
}

export interface StatusTransitions {
  /** Momento en que cada efecto apareció o empeoró. */
  changedAt: Partial<Record<StatusEffectId, number>>;
  /** Efectos que acaban de terminar y se están desvaneciendo. */
  removed: { effect: StatusEffect; at: number }[];
}

interface StatusTransitionOptions {
  /** Mientras está en pausa solo registra el estado, sin animar: la exploración no anima lo que cambió en combate. */
  paused?: boolean;
  /** Resalta los estados de cordura presentes al montar: un combate empieza justo al entrar en la sala que los empeora. */
  announceSanityOnMount?: boolean;
}

/** Retraso negativo para que una animación siga por donde iba aunque la tarjeta se vuelva a montar. */
export function animationOffset(at: number): string {
  return `-${Math.min(STATUS_ANIMATION_MS, Date.now() - at)}ms`;
}

/** Detecta los efectos que aparecen, empeoran o terminan en cada integrante para animar sus insignias. */
export function useStatusTransitions(party: CharacterState[], { paused = false, announceSanityOnMount = false }: StatusTransitionOptions = {}): Record<string, StatusTransitions> {
  const previous = useRef<Map<string, StatusEffect[]> | null>(null);
  const wasPaused = useRef(paused);
  const [transitions, setTransitions] = useState<Record<string, StatusTransitions>>({});

  useEffect(() => {
    const before = previous.current;
    const current = new Map(party.map((character) => [character.id, getStatusEffects(character)]));
    previous.current = current;
    const silent = paused || wasPaused.current;
    wasPaused.current = paused;
    if (silent) return;

    const now = Date.now();
    const found: Record<string, StatusTransitions> = {};
    for (const [characterId, effects] of current) {
      const earlier = before?.get(characterId) ?? (announceSanityOnMount && !before ? effects.filter((effect) => !SANITY_EFFECTS.has(effect.id)) : effects);
      const changedAt: StatusTransitions["changedAt"] = {};
      for (const effect of effects) {
        if (!QUIET_EFFECTS.has(effect.id) && effect.value > (earlier.find((item) => item.id === effect.id)?.value ?? 0)) changedAt[effect.id] = now;
      }
      const removed = earlier.filter((effect) => !QUIET_EFFECTS.has(effect.id) && !effects.some((item) => item.id === effect.id)).map((effect) => ({ effect, at: now }));
      if (Object.keys(changedAt).length > 0 || removed.length > 0) found[characterId] = { changedAt, removed };
    }
    if (Object.keys(found).length === 0) return;
    setTransitions((existing) => {
      const merged = { ...existing };
      for (const [id, next] of Object.entries(found)) {
        merged[id] = { changedAt: { ...existing[id]?.changedAt, ...next.changedAt }, removed: [...(existing[id]?.removed ?? []), ...next.removed] };
      }
      return merged;
    });
    // Sin limpieza: el party cambia a menudo y cada temporizador solo retira lo que ya terminó de animarse.
    window.setTimeout(() => setTransitions((existing) => pruneTransitions(existing, Date.now())), STATUS_ANIMATION_MS + 50);
  }, [party, paused, announceSanityOnMount]);

  return transitions;
}

function pruneTransitions(existing: Record<string, StatusTransitions>, now: number): Record<string, StatusTransitions> {
  const alive = (at: number) => now - at < STATUS_ANIMATION_MS;
  return Object.fromEntries(Object.entries(existing).map(([id, entry]) => [id, {
    changedAt: Object.fromEntries(Object.entries(entry.changedAt).filter(([, at]) => alive(at as number))),
    removed: entry.removed.filter((item) => alive(item.at)),
  }]));
}
