# 2026-12-30 — Ajustes del sangrado y nuevos efectos de estado

**Contexto:** tras implementar el modelo común de efectos de estado, el sangrado era débil (una acumulación por Desgarro y sin efecto fuera del combate), los toasts sobre la tarjeta resultaban intrusivos y el catálogo solo tenía los efectos del MVP.

| Decisión | Motivo | Dónde se aplica |
| --- | --- | --- |
| Desgarro aplica 2 acumulaciones de sangrado. | Que el sangrado sea una amenaza real. | [diseno/combate.md](../diseno/combate.md), [diseno/efectos-de-estado.md](../diseno/efectos-de-estado.md) |
| El sangrado actúa y pierde una acumulación al entrar en cada sala, igual que al comenzar una fase del jugador. El veneno solo causa daño en combate. | Que no baste con terminar el combate para dejar de sangrar. Se cuenta por sala porque la exploración no tiene turnos. | [diseno/efectos-de-estado.md](../diseno/efectos-de-estado.md) |
| Los toasts de efectos se sustituyen por animaciones del propio icono: se resalta al aparecer o empeorar y se desvanece al terminar. | Menos ruido sobre la tarjeta; el cambio se ve donde está el efecto. | [diseno/efectos-de-estado.md](../diseno/efectos-de-estado.md) |
| Las cartas que resuelven un efecto muestran su icono y cuántas acumulaciones eliminan. | Saber qué cura cada carta sin leer la descripción. | [diseno/efectos-de-estado.md](../diseno/efectos-de-estado.md) |
| Nuevos efectos sin acumulaciones: Hambre, Confuso, Huesos rotos, Envenenado, Gangrena, Ceguera, Quemadura y Paralizado. Se añaden para usarlos en futuros enemigos y eventos. | Ampliar el catálogo antes de diseñar el contenido que los aplique. | [diseno/efectos-de-estado.md](../diseno/efectos-de-estado.md) |
| Nuevos remedios: Antídoto, Hierba verde y Agua. Entran en la pool de las despensas, que dan una provisión adicional. | Que los nuevos efectos tengan cura accesible. | [diseno/cartas-y-equipo.md](../diseno/cartas-y-equipo.md#consumibles), [diseno/mazmorra.md](../diseno/mazmorra.md#despensas) |

Interpretaciones tomadas al implementar, a confirmar:

- **Gangrena:** quita 3 de vida máxima al aplicarse y la Hierba verde la devuelve, porque una pérdida única no necesitaría cura.
- **Confuso:** dura una ronda; el afectado pierde su siguiente fase. Los enemigos solo pueden sufrir este estado por ahora.
- **Ceguera y Huesos rotos:** como no tienen remedio, persisten durante toda la partida.
- **Envenenado:** sigue activo tras el combate hasta usar Antídoto, aunque fuera del combate no causa daño (decidido después: no se aplica fuera de combate).
