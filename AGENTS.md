# Instrucciones para agentes

## Contexto del proyecto

Juego roguelite deckbuilder para navegador. La documentación está en `docs/`; empieza por `docs/README.md`, que indica qué documento leer según la tarea. No hace falta leer toda la carpeta: lee solo los documentos que afectan a lo que vas a cambiar.

- `docs/diseno/` es la fuente de verdad de las reglas y el contenido. Léelo antes de cambiar reglas o contenido.
- `docs/interfaz/` describe la presentación; no define reglas.
- `docs/tecnico/` recoge la arquitectura y los prerrequisitos de backend.
- `docs/estado.md` es el único documento con el avance: qué está hecho, en qué difiere el código del diseño y qué está pendiente de decidir. Consúltalo antes de empezar.
- `docs/decisiones/` explica por qué se tomaron las decisiones.

Si una regla está marcada como «Provisional» o «Por definir», no la conviertas silenciosamente en una decisión definitiva: conserva el comportamiento existente o explica la duda. Si el código difiere del diseño y la diferencia no figura en `docs/estado.md`, señálalo en lugar de elegir uno de los dos.

## Comandos

En Windows PowerShell usa `npm.cmd`:

- `npm.cmd run dev`: inicia el servidor local.
- `npm.cmd run build`: comprueba TypeScript y genera la compilación de producción.
- `npm.cmd test`: ejecuta las pruebas unitarias de las reglas del juego y los componentes React.
- `npm.cmd run test:watch`: ejecuta Vitest en modo observación.

La compilación y las pruebas son validaciones diferentes; informa por separado cuáles se ejecutaron.

## Límites de arquitectura

- `src/game/model`: tipos y estado del dominio.
- `src/game/content`: definiciones declarativas de cartas, enemigos, acciones enemigas, encuentros y personajes reclutables. Para añadir un enemigo o un personaje, sigue «Cómo añadir un enemigo» o «Cómo añadir un personaje reclutable» en `docs/tecnico/arquitectura.md`.
- `src/game/engine`: reglas del juego. Mantén esta lógica independiente de React y del DOM.
- `src/game/generation`: mapa reproducible, tipos de sala y conexiones.
- `src/game/run`: creación y avance de partidas, entrada y resolución de salas.
- `src/features`: flujos y pantallas del juego (título, exploración, combate, inventario).
- `src/components`: componentes visuales compartidos.
- `src/i18n`: textos traducibles. No escribas textos visibles directamente en los componentes.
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

- Antes de editar, inspecciona el código existente, los documentos pertinentes de `docs/` y `docs/estado.md`.
- Al implementar un cambio de la lista «Diferencias entre diseño y código» de `docs/estado.md`, quítalo de la lista. Al terminar una fase o una parte, actualiza también su estado ahí.
- Si el usuario decide una regla nueva o cambia una existente, actualiza el documento de `docs/diseno/` que la describe (una regla vive en un solo documento) y, si el código aún no la refleja, añádela a `docs/estado.md`. Registra las decisiones relevantes en `docs/decisiones/`.
- Haz cambios acotados al comportamiento solicitado. No amplíes el alcance con sistemas futuros como cuentas, rankings o backend sin que se pidan.
- Usa TypeScript estricto y módulos ES. Evita `any` y conserva el estilo cercano al código existente.
- No añadas dependencias si la tarea puede resolverse con las existentes.
- No añadas ni ejecutes pruebas salvo que el usuario pida pruebas o verificación. Si ejecutas `npm.cmd run build`, informa que fue una compilación, no una prueba.
- No edites `node_modules`, `dist` ni `tsconfig.tsbuildinfo`; son artefactos generados.
- Al terminar, resume qué cambió, qué comando de validación ejecutaste, qué documentos de `docs/` actualizaste y cualquier regla provisional o limitación relevante.
