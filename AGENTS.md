# Instrucciones para agentes

## Contexto del proyecto

Juego roguelite deckbuilder para navegador. Lee `DOCUMENTO_DISENO.md` antes de cambiar reglas o contenido. Ese documento es la fuente de verdad del diseño; si una regla está marcada como provisional o no está definida, no la conviertas silenciosamente en una decisión definitiva: conserva el comportamiento existente o explica la duda.

Las fases 1–4 están implementadas: mapa reproducible de tres pisos, combate, desgaste, eventos, inventario, reclutamiento, equipo y jefe perseguidor. La presentación de exploración en primera persona, animaciones ambientales, «Mirar atrás» y guardado local siguen pendientes. Lee `DOCUMENTO_DISENO.md` para el estado y las reglas de diseño.

## Comandos

En Windows PowerShell usa `npm.cmd`:

- `npm.cmd run dev`: inicia el servidor local.
- `npm.cmd run build`: comprueba TypeScript y genera la compilación de producción.
- `npm.cmd test`: ejecuta las pruebas unitarias de las reglas del juego y los componentes React.
- `npm.cmd run test:watch`: ejecuta Vitest en modo observación.

La compilación y las pruebas son validaciones diferentes; informa por separado cuáles se ejecutaron.

## Límites de arquitectura

- `src/game/model`: tipos y estado del dominio.
- `src/game/content`: definiciones declarativas de cartas y enemigos.
- `src/game/engine`: reglas del juego. Mantén esta lógica independiente de React y del DOM.
- `src/game/generation`: mapa reproducible, tipos de sala y conexiones.
- `src/game/run`: creación y avance de partidas, entrada y resolución de salas.
- `src/features`: flujos y pantallas del juego; `src/features/combat` contiene la pantalla actual de combate.
- `src/components`: componentes visuales compartidos.
- `src/state`: estado de aplicación.
- `src/persistence`: guardado local futuro.
- `src/styles` y `src/assets`: presentación y recursos.

La interfaz debe mostrar el estado y enviar acciones al motor; no dupliques reglas de daño, costes, robo, azar o efectos de estado en componentes React. Mantén las definiciones de contenido en `src/game/content` y usa identificadores estables para las cartas y enemigos.

La generación del mapa y la aleatoriedad del combate deben seguir siendo reproducibles mediante las semillas de `DungeonMap` y `RunState`/`CombatState`. No uses `Math.random()` para resolver reglas del juego.

## Pruebas automatizadas

- Usa Vitest para la lógica de `src/game` y React Testing Library con jsdom para componentes. Coloca las pruebas junto al módulo como `*.test.ts` o `*.test.tsx`.
- En reglas de juego, cubre resultados normales, límites de recursos/cartas y acciones rechazadas sin mutar el estado.
- Usa semillas fijas para probar generación y aleatoriedad reproducible. No dependas de temporizadores o azar real cuando se pueda comprobar el contrato de forma determinista.

## Forma de trabajo

- Antes de editar, inspecciona el código existente y las secciones pertinentes de `DOCUMENTO_DISENO.md`.
- Haz cambios acotados al comportamiento solicitado. No amplíes el alcance con sistemas futuros como cuentas, rankings o backend sin que se pidan.
- Usa TypeScript estricto y módulos ES. Evita `any` y conserva el estilo cercano al código existente.
- No añadas dependencias si la tarea puede resolverse con las existentes.
- No añadas ni ejecutes pruebas salvo que el usuario pida pruebas o verificación. Si ejecutas `npm.cmd run build`, informa que fue una compilación, no una prueba.
- No edites `node_modules`, `dist` ni `tsconfig.tsbuildinfo`; son artefactos generados.
- Al terminar, resume qué cambió, qué comando de validación ejecutaste y cualquier regla provisional o limitación relevante.
