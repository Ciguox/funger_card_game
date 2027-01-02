# Jefe perseguidor

- El jefe perseguidor es algo grande y poderoso que persigue al grupo desde el inicio de la partida y lo obliga a adentrarse en la mazmorra. Es un enemigo propio, con sus partes, acciones y aspecto; no un guardia reforzado: **el Coloso** ([ficha](#el-coloso)).
- La persecución se mide en **metros**. El jefe avanza **10 metros** con:
  - cada **ronda completa de combate** (fase del jugador y fase enemiga);
  - cada **sala** en la que entra el grupo, incluidas las Escaleras;
  - cada **opción elegida en un evento**: recoger algo, responder en una conversación, escuchar los Susurros, usar el Altar o traicionar. Marcharse no cuenta, ni ignorar el evento. Las cartas ofrecidas en un mismo altar cuentan como una sola opción.
- **La distancia no se muestra en números.** El jugador la estima al [mirar atrás](../interfaz/exploracion.md#mirar-atrás), que es gratis: no cuesta metros, turno ni cordura. Un evento puede revelarla o decir cuánto la cambia, como el Altar y la Traición.
- El avance se acumula durante toda la partida y **no se reinicia** al terminar un encuentro, para mantener la tensión y la urgencia.
- Al llegar al límite de la dificultad, el jefe **alcanza al grupo** y lo ataca, también en salas sin combate:
  - **Al entrar en una sala:** aparece en ella y lo que hubiera dentro ya no ocurre.
  - **Al elegir una opción de un evento:** aparece cuando el evento termina, si no se le ha retrasado antes.
  - **En un combate:** los enemigos terminan su fase y, al acabar la ronda, los aplasta y ocupa su lugar. El grupo actúa antes que él.
- **No se puede huir del jefe una vez delante:** quien intenta mirar atrás ve cómo sus tentáculos le cierran el paso. No tiene coste.
- Si el grupo lo derrota al ser alcanzado, gana la partida, aunque esté en el primer piso.
- Si el grupo llega a la sala del jefe, al final de la mazmorra, sin haberlo derrotado, lo combate allí. La sala tiene **dos Pilares de contención**: cuando un pilar se rompe, libera una **Purga** contra el jefe que le causa mucho más daño del que el grupo puede infligirle directamente ([pilares](#pilares-de-contención)).
- **Límites:** 600 metros en fácil, 500 en medio y 400 en difícil, contados por partida (Provisional). Un descenso completo cuesta de media unos 520 ([../estado.md](../estado.md#mediciones-de-balance)): en fácil el jefe solo alcanza a quien se entretiene, en medio llega al final y en difícil, en el cuarto piso. El jugador puede retrasarlo así:
  - **Altar:** un evento en el que se sacrifican cartas del inventario o de los mazos de los integrantes vivos. Cada ofrenda es un consumible o una pieza de equipo **con todas sus copias** de la misma pila (el inventario o un mazo). Un consumible retrasa al jefe **30 metros** y un equipo **60**, tenga las copias que tenga, hasta **3 ofrendas** por altar (Provisional). Aparece en el Pasillo de Prisiones, el Sendero, la Gruta, la Galería, las Salas del Laboratorio y la Cámara del núcleo ([mazmorra.md](mazmorra.md#secciones-y-eventos-por-región)).
  - **Traición:** al encontrar a cualquier personaje reclutable, antes de hablar con él o durante la conversación, el grupo puede dejarlo atado para el jefe. El jefe se retrasa **100 metros** mientras lo devora, cada integrante vivo pierde **1 de cordura** y ese personaje no vuelve a aparecer en la partida (Provisional). Traicionar al Héroe deja además la [Lanza Sergal](cartas-y-equipo.md#armas).
  - El avance del jefe no baja de 0: retrasarlo al principio de la partida no acumula metros a favor. Los 10 metros de la propia opción se suman antes de aplicar el retraso, así que el resultado es 10 metros menor.
- Las dificultades cambian este límite y la [vida de los enemigos](combate.md#enemigos), incluida la del Coloso y sus pilares.

## El Coloso

Un autómata gigante poseído por la corrupción, custodio del Núcleo. No suelta botín. Se compone de un **cuerpo** y **cuatro tentáculos**, cada uno con su propia vida. Valores provisionales.

- **Cuerpo:** 150 de vida en una sola parte. No tiene acciones por ahora. **Destruirlo es la única forma de derrotar al Coloso**; los tentáculos caen con él.
- **Tentáculos:** 12 de vida cada uno. Son los que atacan, cada uno siempre con la misma acción:

| Tentáculo | Acción | Recarga |
| --- | --- | ---: |
| Eléctrico | **Descarga:** 3 de daño y Confuso. | 1 turno |
| Ardiente | **Llamarada corrupta:** 4 de daño y Quemadura. | 1 turno |
| Aplastante | **Aplastamiento:** 6 de daño. | 2 turnos |
| Constrictor | **Constricción:** 5 de daño; con un 50% de probabilidad, además Huesos rotos. | 2 turnos |

- **Recarga:** tras atacar, un tentáculo pasa sin actuar los turnos de su recarga. Al empezar el combate, los de 1 turno tienen el ataque preparado y los de 2 atacan desde la segunda ronda.
- **Regeneración:** un tentáculo destruido pierde el ataque que preparaba y no actúa durante **2 turnos**: la fase enemiga de esa ronda y la de la siguiente. Después vuelve con toda su vida y el ataque preparado. No hay límite de veces.
- **Muñeca extraña:** quien la lleve puede hacerle perder sus ataques de una ronda ([cartas-y-equipo.md](cartas-y-equipo.md#accesorios-y-almas)).
- **En solitario:** el tentáculo eléctrico apunta siempre al único personaje y puede dejarlo sin cartas una ronda de cada dos. Es intencionado: penaliza enfrentarse solo al Coloso.
- **Puntería:** los ataques contra el cuerpo y los tentáculos aciertan siempre, salvo por los efectos de estado de quien ataca.
- **Ilusiones:** el cuerpo y los pilares no se duplican; solo se copian los tentáculos en pie ([combate.md](combate.md#ilusiones)).
- No tiene Ira. Los efectos de estado están en [efectos-de-estado.md](efectos-de-estado.md).

## Pilares de contención

- Solo en la sala del jefe: el Coloso aparece entre dos pilares. Si alcanza antes al grupo, llega sin ellos.
- Cada pilar tiene **25 de vida** en una sola parte, que los ataques siempre aciertan. No actúan y no hace falta romperlos para ganar: el combate termina al derrotar al Coloso.
- **Purga:** al romperse un pilar, el cuerpo del Coloso recibe **40 de daño** y **todos los tentáculos en pie quedan destruidos** y empiezan a regenerarse. Los que ya lo estaban no reinician su regeneración. La Purga puede derrotarlo.

**Por definir:** las habilidades del cuerpo del Coloso y los valores definitivos del Coloso, los pilares, el Altar y la Traición.
