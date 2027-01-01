# Herramientas de prueba

Herramientas para probar el juego en el navegador y ajustar sus métricas. Aparecen al activar el **modo desarrollador** en los ajustes del título ([../interfaz/ajustes.md](../interfaz/ajustes.md)); también están en la compilación de producción, ocultas hasta activarlo.

## Panel de depuración

Fuera de combate, el botón **🛠 Depuración** (abajo a la izquierda) o la tecla **º** (`` ` ``) abren el panel:

- **Semilla** de la partida, con un botón para copiarla.
- **Grupo:** vida, hambre y cordura de cada integrante (la vida no baja de 1, porque fuera de combate solo mata el hambre) y los estados, que se ponen y quitan con un clic. Poner un estado solo lo marca: no aplica el efecto que tiene al recibirse, como la vida máxima que quita Huesos rotos.
- **Inventario:** añade cualquier carta del catálogo.
- **Jefe:** adelanta o retrasa el contador de rondas (−10, −1, +1, +10), sin bajar de 0.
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

## Herramientas de balance previstas

Los objetivos de balance de [../estado.md](../estado.md#valores-provisionales-para-validar-en-pruebas) aún no se pueden medir. El registro de partidas mide la duración real; queda planificado, sin implementar:

- **Simulador de balance:** un script que juega N partidas por dificultad con un bot de reglas sencillas y resume la tasa de victoria, las rondas y acciones por partida, el piso y la causa de muerte, el margen frente al jefe, la puntuación, el uso del Altar y la Traición y el daño recibido por enemigo. Los valores ajustables se agruparán en un `content/tuning.ts` que el simulador pueda variar sin tocar el código.
