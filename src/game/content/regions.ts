import type { RegionId } from "../model/types";

/**
 * Regiones posibles de cada piso, en orden: la mazmorra tiene un piso por entrada. Con varias, el piso sortea una
 * con la misma probabilidad y puede repetir la del anterior. Sus secciones y eventos están en content/rooms.ts.
 * Cómo añadir una región: docs/tecnico/arquitectura.md.
 */
export const FLOOR_REGIONS: readonly (readonly RegionId[])[] = [
  ["prisons"],
  ["caverns", "thicket"],
  ["mines", "thicket"],
  ["laboratory"],
  ["core"],
];
