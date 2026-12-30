# 2026-12-30 — Ajustes y herramientas de prueba

## Ajustes y modo desarrollador

- **Contexto:** no había forma de reproducir una partida, ni de llegar a un punto concreto (el jefe, un piso, un estado) sin jugar hasta él, ni de medir los objetivos de balance.
- **Decisión:** un menú de ajustes en el título con la velocidad de animación, la semilla y la dificultad recordada, y un modo desarrollador que muestra un panel de depuración, botones para ganar o perder un combate y escenarios por URL. Las herramientas van también en la compilación de producción, ocultas hasta activar el modo, para que otros puedan probar una versión publicada.
- **Motivo:** probar y ajustar el juego sin depender del entorno de desarrollo.
- **Dónde se aplica:** [interfaz/ajustes.md](../interfaz/ajustes.md) y [tecnico/herramientas.md](../tecnico/herramientas.md).

## Tiradas visibles

- **Decisión:** las tiradas de dado y los fallos no son un ajuste de «registro detallado»: se muestran siempre, como parte del combate, con animaciones propias.
- **Dónde se aplica:** [interfaz/combate.md](../interfaz/combate.md#mano).

## Balance

- **Decisión:** el simulador de balance jugará con un bot de reglas sencillas, más cercano a un jugador real que uno aleatorio. Se implementará después, junto con la telemetría local.
- **Dónde se aplica:** [tecnico/herramientas.md](../tecnico/herramientas.md#herramientas-de-balance-previstas).

## Interpretaciones de la implementación

Pendientes de confirmar:

- «Rápida» duplica la velocidad de las animaciones; «Sin animaciones» las reduce a casi 0 ms y deja las animaciones infinitas (como el polvo del título) en su estado final. El retardo inicial de una animación CSS no se acelera.
- La semilla escrita no se guarda entre partidas, y solo admite cifras (hasta 10).
- El botón para revelar todas las salas del mapa general, que antes veía cualquier jugador, pasa a ser exclusivo del modo desarrollador.
- Los escenarios por URL solo funcionan con el modo desarrollador activo.
- Ganar un combate desde el panel no reparte botín y deja los pilares en pie.
