# 2026-12-30 — Puntuación y muertes

## Puntuación ajustable

- **Contexto:** la fórmula de [diseno/puntuacion.md](../diseno/puntuacion.md) estaba definida pero no implementada.
- **Decisión:** la puntuación es una lista de términos (cantidad × puntos) más el multiplicador de dificultad, para poder añadir parámetros en el futuro sin tocar los demás. La pantalla final la muestra como una operación, sin la mano de consumibles, y «Reiniciar descenso» tiene una animación antes de volver al título.
- **Motivo:** que el jugador vea de dónde sale cada punto y que el sistema crezca con el juego.
- **Dónde se aplica:** [diseno/puntuacion.md](../diseno/puntuacion.md) y [tecnico/arquitectura.md](../tecnico/arquitectura.md#cómo-añadir-un-término-de-puntuación).

## Personajes muertos

- **Contexto:** un muerto seguía en el grupo y sus cartas quedaban inutilizables en el combate y en el inventario.
- **Decisión:** al morir, el personaje desaparece con sus cartas (no pasan al inventario). En combate, su ficha y sus cartas de la mano se desvanecen con una animación y el resto se recoloca, también con animación.
- **Dónde se aplica:** [diseno/supervivencia.md](../diseno/supervivencia.md#derrota-y-final-de-partida) e [interfaz/combate.md](../interfaz/combate.md#botín-y-final).

## Interpretaciones de la implementación

Pendientes de confirmar:

- En un mazo, todas las copias de una pieza de equipo cuentan como una; en el inventario, cada copia cuenta como una pieza.
- Una capa superada es una capa con alguna sala completada; las Escaleras no cuentan. El total se redondea al entero más cercano.
- El contador de muertos y la profundidad se muestran en la pantalla final; todavía no se guardan, porque no hay guardado local.
- El botón que el diseño llamaba «Empezar otra expedición» pasa a llamarse «Reiniciar descenso», y sigue volviendo a la pantalla de título.
- En combate, el muerto sigue en el estado del combate hasta el final, pero oculto; sale del grupo al terminar. Fuera de combate (por sangrado al entrar en una sala) sale del grupo directamente: los demás se recolocan con animación, pero su ficha no se desvanece.
- La pantalla de título aparece con un fundido desde negro (2,2 s), al abrir el juego y al reiniciar, para que ambas transiciones sean más ominosas.
- Fuera de combate los efectos de estado no matan (dejan 1 de vida): así se evita que el último integrante muera al entrar en una sala y aun así se pueda jugar su evento antes de perder. Hoy el único efecto que daña explorando es el sangrado; el hambre fuera de combate no daña.
- La recolocación también anima las cartas de la mano que cierran el hueco cuando se juega una carta.
