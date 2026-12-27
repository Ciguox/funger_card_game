# Instrucciones para agentes

## Contexto del proyecto

Juego roguelite deckbuilder para navegador. Lee `DOCUMENTO_DISENO.md` antes de cambiar reglas o contenido. Ese documento es la fuente de verdad del diseño; si una regla está marcada como provisional o no está definida, no la conviertas silenciosamente en una decisión definitiva: conserva el comportamiento existente o explica la duda.

La fase actual tiene un combate jugable de prueba con un personaje, zombi y guardia. El alcance futuro y las reglas previstas están descritos en el documento de diseño.

## Comandos

En Windows PowerShell usa `npm.cmd`:

- `npm.cmd run dev`: inicia el servidor local.
- `npm.cmd run build`: comprueba TypeScript y genera la compilación de producción.

Todavía no hay una suite de pruebas automatizadas. No afirmes que se ejecutaron pruebas si solo se compiló el proyecto.

## Límites de arquitectura

- `src/game/model`: tipos y estado del dominio.
- `src/game/content`: definiciones declarativas de cartas y enemigos.
- `src/game/engine`: reglas del juego. Mantén esta lógica independiente de React y del DOM.
- `src/game/generation`: generación futura del mapa y encuentros.
- `src/game/run`: creación y avance de partidas.
- `src/features`: flujos y pantallas del juego; `src/features/combat` contiene la pantalla actual de combate.
- `src/components`: componentes visuales compartidos.
- `src/state`: estado de aplicación.
- `src/persistence`: guardado local futuro.
- `src/styles` y `src/assets`: presentación y recursos.

La interfaz debe mostrar el estado y enviar acciones al motor; no dupliques reglas de daño, costes, robo, azar o efectos de estado en componentes React. Mantén las definiciones de contenido en `src/game/content` y usa identificadores estables para las cartas y enemigos.

La aleatoriedad de la partida debe seguir siendo reproducible mediante la semilla de `CombatState`. No uses `Math.random()` para resolver reglas del motor.

## Forma de trabajo

- Antes de editar, inspecciona el código existente y las secciones pertinentes de `DOCUMENTO_DISENO.md`.
- Haz cambios acotados al comportamiento solicitado. No amplíes el alcance con sistemas futuros como cuentas, rankings o backend sin que se pidan.
- Usa TypeScript estricto y módulos ES. Evita `any` y conserva el estilo cercano al código existente.
- No añadas dependencias si la tarea puede resolverse con las existentes.
- No añadas ni ejecutes pruebas salvo que el usuario pida pruebas o verificación. Si ejecutas `npm.cmd run build`, informa que fue una compilación, no una prueba.
- No edites `node_modules`, `dist` ni `tsconfig.tsbuildinfo`; son artefactos generados.
- Al terminar, resume qué cambió, qué comando de validación ejecutaste y cualquier regla provisional o limitación relevante.
