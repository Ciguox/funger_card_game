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

## Estructura

- `src/game/model`: estado y tipos del dominio.
- `src/game/content`: definiciones de cartas y enemigos.
- `src/game/engine`: reglas de combate y aleatoriedad reproducible.
- `src/game/generation`: generación futura del mapa y encuentros.
- `src/game/run`: creación y avance de una partida.
- `src/features`: pantallas y flujos de exploración, combate, party, inventario y resultado.
- `src/components`: componentes compartidos.
- `src/state`: estado de aplicación.
- `src/persistence`: guardado local y migraciones futuras.
- `src/styles` y `src/assets`: presentación y recursos visuales.

La primera pantalla es una vista de inspección del combate inicial. Las acciones de combate viven en `src/game/engine/combat.ts`, separadas de React.
