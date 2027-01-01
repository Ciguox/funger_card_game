# Funger Card Battle

Prototipo de roguelite deckbuilder para navegador.

## Desarrollo local

```powershell
npm.cmd install
npm.cmd run dev
```

Para generar la compilación de producción:

```powershell
npm.cmd run build
```

Para ejecutar las pruebas unitarias del motor de juego y los componentes React:

```powershell
npm.cmd test
```

## Documentación

El diseño del juego, la interfaz, la arquitectura y el estado del proyecto están en [`docs/`](docs/README.md).

## Estructura

- `src/game/model`: estado y tipos del dominio.
- `src/game/content`: definiciones de cartas y enemigos.
- `src/game/engine`: reglas de combate y aleatoriedad reproducible.
- `src/game/generation`: mapa reproducible, tipos de sala y conexiones.
- `src/game/run`: creación y avance de una partida, entrada y resolución de salas.
- `src/features`: pantallas y flujos de exploración, combate, party, inventario y resultado.
- `src/components`: componentes compartidos.
- `src/state`: estado de aplicación.
- `src/persistence`: guardado local y migraciones futuras.
- `src/styles` y `src/assets`: presentación y recursos visuales.

La aplicación inicia una expedición reproducible de cinco pisos con salas, encuentros, eventos, inventario, reclutamiento y un jefe perseguidor. El hambre y la cordura bajan cada dos salas; el progreso se conserva entre encuentros durante la sesión. Las reglas de combate viven en `src/game/engine/combat.ts` y el avance de partida en `src/game/run/run.ts`, separados de React.
