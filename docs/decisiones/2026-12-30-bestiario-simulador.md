# 2026-12-30 — Bestiario y simulador de combate

## Bestiario

- **Decisión:** un bestiario en el título con una entrada por enemigo, que se desbloquea al derrotarlo en una expedición y lleva un contador de derrotas. Las entradas bloqueadas se ven como «???», para saber cuántas faltan.
- **Motivo:** dar progresión entre partidas y una referencia de los enemigos.
- **Dónde se aplica:** [interfaz/bestiario-simulador.md](../interfaz/bestiario-simulador.md#bestiario).

## Simulador de combate

- **Decisión:** un combate jugable de práctica, que se abre desde el bestiario, con el grupo y los enemigos que elija el jugador, solo entre los enemigos descubiertos (todos en modo desarrollador). Sus derrotas no cuentan para el bestiario. La simulación automática con un bot sigue planificada como parte del simulador de balance.
- **Dónde se aplica:** [interfaz/bestiario-simulador.md](../interfaz/bestiario-simulador.md#simulador-de-combate) y [tecnico/herramientas.md](../tecnico/herramientas.md#herramientas-de-balance-previstas).

## Interpretaciones de la implementación

Pendientes de confirmar:

- Las estructuras (los Pilares de contención) no tienen entrada en el bestiario.
- Cuenta todo enemigo derrotado en un combate de partida, aunque el grupo pierda ese combate; también los derrotados con el botón «Ganar combate» del modo desarrollador.
- El simulador ofrece como integrantes al personaje inicial y a todos los reclutables del catálogo, también al Héroe, aunque no sea jugable; sin límites de copias de equipo, solo el del tamaño del mazo.
- El bestiario, el simulador y los ajustes son modales sobre el título, para no repetir su animación de entrada al volver. El combate del simulador cubre toda la pantalla sin desmontar el título.
- En modo desarrollador, el bestiario muestra también las entradas no descubiertas, con contador 0, pero la cabecera solo cuenta las descubiertas.
- La carta del bestiario conserva la cara visible al elegir otro enemigo. Las ilustraciones son emojis provisionales en la capa de presentación (`BestiaryScreen`), como las de las cartas.
- En el simulador, el botín se descarta y el jefe perseguidor no irrumpe. Elegir al Coloso ocupa los tres puestos con su sala.
