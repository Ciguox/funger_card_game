# 2027-01-02 — Armas, cofres y copias

## Ampliación de armas

- **Contexto:** solo había dos armas de equipo. Hacen falta más cartas antes de pensar en formas de jugar.
- **Decisión:** se añaden 18 armas con los valores propuestos, sin ajustar las que quedan por encima o por debajo de otras.
- **Motivo:** el balance se hará con todos los objetos en el juego. Quedan señaladas: el Lucero del Alba supera a la Cimitarra, la Maza de hierro al Hacha, la Cimitarra a la Espada cruda, y las Tijeras de hueso hacen de media lo mismo que la Espada larga por el doble de hambre.
- **Dónde se aplica:** [diseno/cartas-y-equipo.md](../diseno/cartas-y-equipo.md#armas).

## El equipo llega con todas sus copias

- **Contexto:** cada hallazgo daba una sola carta, y hay pocas salas y eventos para reunir copias para hasta cuatro personajes.
- **Decisión:** al encontrar una pieza se reciben todas las copias que admite un mazo. Vale para eventos, botín y personajes, también para la Espada larga y el Escudo.
- **Motivo:** que un hallazgo baste para equipar a un personaje.
- **Dónde se aplica:** [diseno/cartas-y-equipo.md](../diseno/cartas-y-equipo.md#equipamiento).

## Cofres y estados en los enemigos

- **Decisión:** el Cofre es un evento de todas las regiones que ofrece dos armas para elegir una. Los enemigos pueden sufrir Sangrado, Envenenado, Gangrena y Confuso.
- **Dónde se aplica:** [diseno/mazmorra.md](../diseno/mazmorra.md#cofres) y [diseno/efectos-de-estado.md](../diseno/efectos-de-estado.md#en-los-enemigos).

## El Altar consume todas las copias

- **Contexto:** con el equipo completo en cada hallazgo, ofrecer sus copias de una en una retrasaba al jefe 60 metros por cada una.
- **Decisión:** un equipo se ofrece con todas sus copias y cuenta como una sola ofrenda. Los consumibles siguen siendo de uno en uno. El borde dorado y las cartas arrastradas lo muestran.
- **Dónde se aplica:** [diseno/jefe.md](../diseno/jefe.md) e [interfaz/exploracion.md](../interfaz/exploracion.md#altar). Cambia la [decisión del Altar](2026-12-30-altar-traicion.md).

## La puntuación cuenta juegos de copias

- **Contexto:** un equipo guardado daba 1 punto por copia y equipado, 1 en total.
- **Decisión:** cada juego de copias vale 1 punto, también en el inventario. Un juego incompleto cuenta como uno.
- **Dónde se aplica:** [diseno/puntuacion.md](../diseno/puntuacion.md).

## Remedios y Agua

- **Decisión:** el alijo puede ofrecer también Antídoto y Hierba verde. El Agua se reserva para la Espesura: sale de las despensas, los suministros del Laboratorio y el botín de los enemigos.
- **Dónde se aplica:** [diseno/cartas-y-equipo.md](../diseno/cartas-y-equipo.md#consumibles), [diseno/mazmorra.md](../diseno/mazmorra.md) y [diseno/enemigos.md](../diseno/enemigos.md).

## Interpretaciones de la implementación

Pendientes de confirmar:

- En el Altar, «todas las copias» son las de la misma pila: las que lleve otro integrante no arden.
- Las armas exclusivas admiten ataques consumibles, como la Daga.
- Las copias del botín se pueden repartir y entran en la mano al asignarlas, como cualquier otro botín.
- Un ataque que cuesta más hambre de la que queda se puede usar: gasta la que haya.
- Si el equipo que deja un personaje traicionado no cabe en el inventario, se pierde.
- El sangrado y el veneno afectan al cuerpo y a los tentáculos del Coloso; la Gangrena de un tentáculo desaparece al regenerarse.
