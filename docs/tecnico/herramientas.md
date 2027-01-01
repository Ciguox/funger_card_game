# Herramientas de prueba

Herramientas para probar el juego en el navegador y ajustar sus métricas. Aparecen al activar el **modo desarrollador** en los ajustes del título ([../interfaz/ajustes.md](../interfaz/ajustes.md)); también están en la compilación de producción, ocultas hasta activarlo.

## Panel de depuración

Fuera de combate, el botón **🛠 Depuración** (abajo a la izquierda) o la tecla **º** (`` ` ``) abren el panel:

- **Semilla** de la partida, con un botón para copiarla.
- **Grupo:** vida, hambre y cordura de cada integrante (la vida no baja de 1, porque fuera de combate solo mata el hambre) y los estados, que se ponen y quitan con un clic. Poner un estado solo lo marca: no aplica el efecto que tiene al recibirse, como la vida máxima que quita Huesos rotos.
- **Inventario:** añade cualquier carta del catálogo.
- **Jefe:** muestra a cuántos metros está y lo acerca o aleja (−100, −10, +10, +100), hasta la distancia inicial. En combate, la distancia se lee junto a los botones de ganar y perder. Es el único sitio donde se ve durante la partida.
- **Sala:** entra en cualquier sección y evento de la región del piso (por ejemplo, «Pasillo · Altar»). Sustituye a la sala actual o, en la entrada y en las Escaleras, a la primera a la que llevan. No aplica desgaste ni sangrado ni cuenta como sala nueva, así que se puede repetir. Para probar otra región, primero hay que ir a su piso.
- **Ir a:** la entrada de cualquier piso (sus Escaleras de llegada) o la sala del jefe.

En combate, dos botones abajo a la izquierda permiten **ganar** (sin botín) o **perder** el combate al instante. En el mapa general, el botón para revelar todas las salas también es exclusivo del modo desarrollador, y en el simulador de combate ([../interfaz/bestiario-simulador.md](../interfaz/bestiario-simulador.md)) se pueden elegir todos los enemigos, no solo los descubiertos; el bestiario también muestra todas sus entradas. Ganar un combate de partida desde estos botones también cuenta para el bestiario.

Las acciones son funciones puras de `src/game/debug/debug.ts`; la interfaz solo las llama, igual que al motor.

## Escenarios por URL

Con el modo desarrollador activo, estos parámetros empiezan la partida sin pasar por el título, con la última dificultad elegida:

| Parámetro | Efecto |
| --- | --- |
| `seed=1729` | Usa esa semilla. |
| `scenario=boss` | Empieza en el combate de la sala del jefe. |
| `scenario=floor-N` | Empieza en la entrada del piso N (de 2 a 5). |

Por ejemplo, `http://localhost:5173/?scenario=boss&seed=1729`. Sin modo desarrollador, los parámetros se ignoran. Estas partidas no se guardan, para no sustituir a la partida en curso.

## Pruebas de componentes

Las pruebas de React Testing Library recorren los flujos principales en jsdom: título y ajustes (`features/title/TitleScreen.test.tsx`) y partida completa (`app/App.test.tsx`): del título a la exploración, el panel hasta la sala del jefe, un escenario por URL, la victoria, la pantalla final y el reinicio. Las del simulador están en `features/simulator/SimulatorScreen.test.tsx`. El guardado, los ajustes con Esc, el abandono y el reinicio del progreso se prueban de principio a fin en `app/savedGame.test.tsx`; el altar, el reclutamiento y el historial, junto a su componente. `src/test/setup.ts` limpia todo lo guardado en el navegador y la URL entre pruebas y simula `matchMedia`, que jsdom no implementa.

Para probar un flujo, conviene activar el modo desarrollador y saltar al punto que interesa con las funciones de depuración en lugar de jugar hasta él. Con la velocidad «Sin animaciones», los temporizadores de animación duran 0 ms.

## Versión publicada

Cada push a `main` o `development` ejecuta los tests, compila y publica el juego en GitHub Pages (`.github/workflows/pages.yml`), en `https://ciguox.github.io/funger_card_game/`, para probarlo desde el móvil. El build usa rutas relativas (`base: "./"` en `vite.config.ts`). Los ajustes, el bestiario y el modo desarrollador se guardan en el navegador de cada dispositivo.

## Registro de partidas

Cada partida terminada guarda un resumen en el navegador (`persistence/results.ts`), que se ve en el [historial](../interfaz/historial.md) y se exporta en JSON. Lo calcula el motor (`game/run/summary.ts`): semilla, dificultad, resultado, causa de la derrota y enemigos en pie, puntuación por términos, avance del jefe, ruta, reclutados, traicionados y bajas. La interfaz añade la fecha y la duración, que no cuenta el tiempo con la página oculta.

- `debugUsed` marca las partidas con herramientas de depuración: hay que excluirlas al medir el balance.
- `contentVersion` (`game/content/version.ts`) se sube al cambiar el balance, para no mezclar resultados de reglas distintas.

## Simulador de balance

Un bot juega partidas completas con las funciones del motor, sin interfaz, y resume los resultados por dificultad. Los objetivos están en [../estado.md](../estado.md#valores-provisionales-para-validar-en-pruebas).

```text
npm.cmd run balance
npm.cmd run balance -- --runs 5000 --difficulty medium
npm.cmd run balance -- --set tuning.boss.pursuitLimits.hard=30 --set "enemies.*.parts.*=x0.8"
```

| Opción | Efecto |
| --- | --- |
| `--runs` | Partidas por dificultad (2000 por defecto, unos segundos). |
| `--seed` | Primera semilla (1). Las mismas semillas dan las mismas partidas, y todas las dificultades usan las mismas. |
| `--difficulty` | `easy`, `medium` o `hard`; se puede repetir. Por defecto, las tres. |
| `--set ruta=valor` | Cambia un valor numérico solo en esa ejecución; se puede repetir. Raíces: `tuning`, `cards`, `characters`, `enemies`, `actions`, `events` y `rooms`. `*` recorre todas las claves y `x0.8` multiplica el valor actual. |
| `--json archivo` | Guarda todas las partidas para analizarlas aparte. |

Muestra la tasa de victoria con su margen de error, el piso y la causa de las derrotas, cómo se encuentra al jefe, sus pasos frente al límite (un paso son 10 metros), salas, combates, cartas jugadas, reclutados, Altar, Traición y puntuación; y, por enemigo, la vida perdida, los muertos y las derrotas por combate. La vida perdida se atribuye al encuentro completo, con su sangrado, veneno y quemaduras.

- **Código:** `game/balance/` (`combatBot`, `explorationBot`, `playRun`, `report` y `overrides`) y `scripts/balance.mjs`. La aplicación no lo importa, así que no va en la compilación.
- **El bot** sigue reglas sencillas: concentra los ataques en el enemigo que más daño evita, busca el camino más corto para derrotarlo, bloquea según las intenciones visibles, recluta siempre que puede, evita los combates caros y usa las provisiones sin desperdiciarlas. No mira lo que un jugador no ve: a quién apunta cada enemigo, qué copia es una ilusión ni el evento de una sala sin revelar.
- **Límites:** la tasa de victoria depende de su habilidad, así que sirve sobre todo para comparar cambios; para calibrarla hay que contrastarla con el [registro de partidas](#registro-de-partidas). No mide la duración en minutos. No rehace los mazos para quitar cartas flojas.
- **Valores ajustables:** los que no pertenecen a la ficha de una carta, un enemigo o una sala están en `game/content/tuning.ts`. Las reglas los leen al usarlos (no los copies en constantes de módulo) para que `--set` funcione.
