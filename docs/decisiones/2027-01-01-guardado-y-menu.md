# 2027-01-01 — Guardado de la partida y menú durante la partida

- **Contexto:** recargar la página perdía una partida pensada para durar 30–45 minutos, y los ajustes solo estaban en el título.
- **Decisión:** una sola partida guardada automáticamente. Un combate interrumpido se reinicia con la misma semilla en lugar de retomarse. Esc abre los ajustes en todas las pantallas, con **Guardar y salir** y **Abandonar** en lugar de la semilla; por eso los modales de evento ya no se cierran con Esc.
- **Motivo:** reiniciar el combate evita guardar todo su estado, más frágil ante cambios de versión. Se acepta que recargar permita repetir un combate.
- **Dónde se aplica:** [interfaz/ajustes.md](../interfaz/ajustes.md) y [diseno/supervivencia.md](../diseno/supervivencia.md#derrota-y-final-de-partida).

## Interpretaciones de la implementación

Pendientes de confirmar:

- Abandonar puntúa como morir: las barras y los mazos del grupo no suman; las capas superadas y el inventario, sí.
- El inventario, el mapa y las pilas de cartas se siguen cerrando con Esc.
- Un botón ⚙ abre los ajustes en pantallas táctiles.
