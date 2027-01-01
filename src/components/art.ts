import type { BodyPartName, EventId, RegionId, RoomType } from "../game/model/types";

/**
 * Ilustraciones por convención de nombre: basta con guardar el WebP o PNG con el id del catálogo en su carpeta de
 * `assets/images` (docs/tecnico/arquitectura.md#cómo-añadir-una-ilustración). Lo que no tiene archivo usa su emoji.
 */
function byFileName(files: Record<string, string>): Record<string, string> {
  return Object.fromEntries(Object.entries(files).map(([path, url]) => [path.slice(path.lastIndexOf("/") + 1, path.lastIndexOf(".")), url]));
}

const ENEMY_ART = byFileName(import.meta.glob<string>("../assets/images/enemies/**/*.{webp,png}", { eager: true, query: "?url", import: "default" }));
const REGION_ART = byFileName(import.meta.glob<string>("../assets/images/environments/regions/*.{webp,png}", { eager: true, query: "?url", import: "default" }));
const ROOM_ART = byFileName(import.meta.glob<string>("../assets/images/environments/rooms/*.{webp,png}", { eager: true, query: "?url", import: "default" }));
const CHARACTER_ART = byFileName(import.meta.glob<string>("../assets/images/characters/*.{webp,png}", { eager: true, query: "?url", import: "default" }));
const DOOR_ART = byFileName(import.meta.glob<string>("../assets/images/environments/doors/*.{webp,png}", { eager: true, query: "?url", import: "default" }));

/** Personajes cuyo archivo no se llama como su id. */
const CHARACTER_FILES: Record<string, string> = { explorer: "thief" };

/** Ilustraciones de enemigo cuyo archivo no se llama como su id: las piezas del Coloso. */
const ENEMY_FILES: Record<string, string> = {
  pursuer_boss: "colosus",
  pursuer_boss_torso: "colosus_body",
  shock_tentacle: "colosus_tentacle_1",
  burning_tentacle: "colosus_tentacle_2",
  crushing_tentacle: "colosus_tentacle_3",
  constricting_tentacle: "colosus_tentacle_4",
  pursuer_boss_far: "colosus_far",
  pursuer_boss_far_eyes: "colosus_far_eyes",
};

/** Ilustración de respaldo de las puertas y de las regiones. */
const DEFAULT_ART = "default";

/** Puerta de cada sección: varias comparten la misma. Las que no están aquí usan la de respaldo. */
const ROOM_DOORS: Partial<Record<RoomType, string>> = {
  prisons_cell: "cell_door",
  prisons_pantry: "wooden_door",
  prisons_armory: "wooden_door",
  stairs: "stairs",
};

/** De atrás adelante: el torso lleva dibujados los muñones que las piernas tapan mientras siguen enteras. */
const LAYER_ORDER: BodyPartName[] = ["torso", "legs", "head"];

export interface EnemyArtLayer {
  /** null: el enemigo solo tiene una imagen de cuerpo entero. */
  part: BodyPartName | null;
  url: string;
}

function findEnemyArt(name: string): string | undefined {
  return ENEMY_ART[ENEMY_FILES[name] ?? name];
}

/** El jefe visto de lejos, al mirar atrás: el cuerpo y, en otra capa del mismo lienzo, los ojos. */
export function getDistantArt(bossId: string, layer: "body" | "eyes"): string | undefined {
  return findEnemyArt(layer === "body" ? `${bossId}_far` : `${bossId}_far_eyes`);
}

/** Capa de una extremidad, con el mismo lienzo que el cuerpo de su dueño. */
export function getLimbArt(limbId: string): string | undefined {
  return findEnemyArt(limbId);
}

/**
 * Ilustración de un enemigo: por capas (`<id>_<parte>.webp`) o de cuerpo entero (`<id>.webp`). Si falta la forma
 * preferida se usa la otra; vacío si no tiene ninguna.
 */
export function getEnemyArt(enemyId: string, prefer: "layers" | "whole"): EnemyArtLayer[] {
  const layers = LAYER_ORDER.flatMap((part) => {
    const url = findEnemyArt(`${enemyId}_${part}`);
    return url ? [{ part, url }] : [];
  });
  const whole = findEnemyArt(enemyId);
  if (whole && (prefer === "whole" || layers.length === 0)) return [{ part: null, url: whole }];
  return layers;
}

/** Fondo de página de una región (`<región>.webp`), o el de respaldo. */
export function getRegionBackground(region: RegionId): string {
  return REGION_ART[region] ?? REGION_ART[DEFAULT_ART];
}

/** Escena nítida tras las rutas (`<región>_clear.webp`); sin ella se usa el fondo. */
export function getRegionScene(region: RegionId): string {
  return REGION_ART[`${region}_clear`] ?? getRegionBackground(region);
}

/** Ilustración de una sección (`<tipo de sala>.webp`). */
export function getRoomArt(room: RoomType): string | undefined {
  return ROOM_ART[room];
}

/** Ilustración de un evento, en la misma carpeta que las salas (`<evento>.webp`). */
export function getEventArt(event: EventId): string | undefined {
  return ROOM_ART[event];
}

/** Retrato de un integrante de la party. Su id es el del catálogo, seguido de «-…» si es un reclutado o del simulador. */
export function getCharacterArt(memberId: string): string | undefined {
  const characterId = memberId.split("-")[0];
  return CHARACTER_ART[CHARACTER_FILES[characterId] ?? characterId];
}

/** Puerta por la que se entra a una sección (`environments/doors/`); null es la sala del jefe. */
export function getDoorArt(room: RoomType | null): { url: string; passage: boolean } {
  const assigned = room && ROOM_DOORS[room];
  const door = assigned && DOOR_ART[assigned] ? assigned : DEFAULT_ART;
  // Las escaleras y la de respaldo no tienen hoja: su ilustración ya es el hueco.
  return { url: DOOR_ART[door], passage: door === DEFAULT_ART || door === "stairs" };
}
