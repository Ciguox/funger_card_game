# 2026-12-30 — Progresión de regiones

## Cinco pisos con progresión fija

- **Contexto:** la mazmorra tenía tres pisos de región sorteada y solo Prisiones activa. Con tan pocas salas, el desgaste apenas pesaba (era muy raro llegar a perder cordura).
- **Decisión:** cinco pisos con la progresión Prisiones → Cavernas o Espesura → Minas o Espesura → Laboratorio → El núcleo. Todas las regiones se activan, con zombis y guardias como enemigos provisionales.
- **Motivo:** alargar la partida para que el desgaste obligue a pensar estrategias, y dar a cada partida un recorrido reconocible con algo de variación.
- **Dónde se aplica:** [diseno/mazmorra.md](../diseno/mazmorra.md#regiones).

## Espesura repetida

- **Decisión:** los pisos 2 y 3 sortean su región por separado, así que la Espesura puede salir en los dos.
- **Motivo:** se prefirió el sorteo independiente. Se descartó forzar cinco regiones distintas.
- **Dónde se aplica:** [diseno/mazmorra.md](../diseno/mazmorra.md#regiones).

## Escalado con cinco pisos

- **Decisión:** la comida deja de crecer a partir del tercer piso, como los enemigos y el requisito de reclutamiento. Los límites del jefe se mantienen en 120/60/40, y se añadirán dos formas de retrasarlo: un evento para sacrificar cartas y la traición de un personaje reclutable, que el jefe devora.
- **Motivo:** que los pisos profundos no compensen el desgaste con más comida, y que la presión del jefe se gestione con decisiones costosas en lugar de con un límite más alto. Se descartaron la comida lineal y escalar los límites ×5/3.
- **Dónde se aplica:** [diseno/mazmorra.md](../diseno/mazmorra.md#despensas) y [diseno/jefe.md](../diseno/jefe.md).

## Fondo por región

- **Decisión:** mientras no haya arte, cada región cambia el color del fondo con tonos marcados sobre la paleta oscura del juego.
- **Motivo:** que el cambio de región se note de un vistazo sin perder la penumbra. Se descartaron los tonos sutiles y cambiar también el color de acento de la interfaz.
- **Dónde se aplica:** [diseno/mazmorra.md](../diseno/mazmorra.md#regiones).

## Interpretaciones de la implementación

Pendientes de confirmar:

- Zombis en Bestias, Criaturas, Monstruos y Experimentos; guardias en los que acorralan al Caballero y en Guardianes.
- El Laboratorio no tiene evento de comida, como en su descripción; la garantía de comida de la mazmorra elige una sala de una región que la tenga.
- El objetivo de duración de 30 a 45 minutos de [estado.md](../estado.md) no se ha cambiado.
