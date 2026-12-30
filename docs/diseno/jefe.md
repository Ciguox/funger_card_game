# Jefe perseguidor

- El jefe perseguidor es algo grande y poderoso que persigue al grupo desde el inicio de la partida y lo obliga a adentrarse en la mazmorra. Es un enemigo propio, con sus partes, acciones y aspecto; no un guardia reforzado: **el Coloso** ([ficha](#el-coloso)).
- Cada ronda completa de combate (fase del jugador y fase enemiga) acerca al jefe. El contador cuenta durante toda la partida y **no se reinicia** al terminar un encuentro, para mantener la tensión y la urgencia.
- Al alcanzar el límite de la dificultad, irrumpe durante la siguiente fase enemiga, derrota a los enemigos presentes y ocupa su lugar en el combate. Si el grupo lo derrota entonces, gana la partida, aunque esté en el primer piso.
- Si el grupo llega a la sala del jefe, al final de la mazmorra, sin haberlo derrotado, lo combate allí. La sala tiene **dos Pilares de contención**: cuando un pilar se rompe, libera una **Purga** contra el jefe que le causa mucho más daño del que el grupo puede infligirle directamente ([pilares](#pilares-de-contención)).
- **Límites del MVP:** 120 rondas en fácil, 60 en medio y 40 en difícil, contadas por partida. Se mantienen con los cinco pisos: la presión es mayor y el jugador puede retrasar al jefe así:
  - **Altar:** un evento en el que se sacrifican cartas del inventario o de los mazos de los integrantes vivos. Cada carta retrasa al jefe **3 rondas** (**6** si es equipo), hasta **3 cartas** por altar (Provisional). Aparece en el Pasillo de Prisiones, el Sendero, la Gruta, la Galería, las Salas del Laboratorio y la Cámara del núcleo ([mazmorra.md](mazmorra.md#secciones-y-eventos-por-región)).
  - **Traición:** al encontrar a cualquier personaje reclutable, antes de hablar con él o durante la conversación, el grupo puede dejarlo atado para el jefe. El jefe se retrasa **10 rondas** mientras lo devora, cada integrante vivo pierde **1 de cordura** y ese personaje no vuelve a aparecer en la partida (Provisional).
  - El contador del jefe no baja de 0: retrasarlo al principio de la partida no acumula rondas a favor.
- Las tres dificultades del prototipo solo cambian este límite.
- **Mirar atrás** permite ver al jefe acercándose ([../interfaz/exploracion.md](../interfaz/exploracion.md)).

## El Coloso

Un autómata gigante poseído por la corrupción, custodio del Núcleo. No suelta botín. Valores provisionales.

| Cabeza | Torso | Piernas |
| ---: | ---: | ---: |
| 20 | 150 | 40 |

| Acción | Peso | Efecto |
| --- | ---: | --- |
| Pisotón | 30 | 6 de daño. |
| Descarga | 20 | 3 de daño y Confuso. |
| Llamarada corrupta | 20 | 4 de daño y Quemadura. |
| Garra hidráulica | 15 | 5 de daño; con un 50% de probabilidad, además Huesos rotos. |
| Susurro de la corrupción | 14 | Todos los integrantes vivos pierden 2 de cordura. |
| Fallo de sistema | 1 | Sin efecto. |

- **Ira — Sobrecarga:** 10 de daño con un 50% de probabilidad de fallar; la Ira termina después. Entra en Ira al **perder una parte** sin caer (en la práctica, las piernas) y al recibir una **Purga**. Su intención cambia a Sobrecarga en ese momento, para que el jugador la vea venir.
- Los efectos de estado están en [efectos-de-estado.md](efectos-de-estado.md).

## Pilares de contención

- Solo en la sala del jefe: el Coloso aparece entre dos pilares. Si irrumpe en otro combate, llega sin ellos.
- Cada pilar tiene **25 de vida** en una sola parte, que los ataques siempre aciertan. No actúan y no hace falta romperlos para ganar: el combate termina al derrotar al Coloso.
- **Purga:** al romperse un pilar, el Coloso recibe **40 de daño en el torso**, queda **Confuso** una ronda y entra en Ira. La Purga puede derrotarlo.

**Por definir:** los valores definitivos del Coloso, los pilares, el Altar y la Traición.
