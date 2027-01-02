# Combate

La presentación de esta pantalla está en [../interfaz/combate.md](../interfaz/combate.md). Los efectos de estado están en [efectos-de-estado.md](efectos-de-estado.md).

## Enemigos

- En un combate puede haber hasta **tres enemigos**.
- Los enemigos suelen tener tres partes del cuerpo: **cabeza, torso y piernas**.
- Las dos piernas forman una única parte; el jugador elige entre tres objetivos: cabeza, torso y piernas.
- Cada parte tiene su propia barra de vida. Sus valores dependen del enemigo.
- **Dificultad:** la vida de cada parte se multiplica por **0,8** en fácil, **1** en medio y **1,2** en difícil, redondeando hacia arriba. Se aplica a todos los enemigos, también a los invocados, al jefe y a sus pilares. Las fichas muestran la vida en dificultad media.
- Destruir las piernas garantiza que los ataques posteriores acierten en la cabeza.
- Cuando la vida de la cabeza o del torso llega a cero, ese enemigo es derrotado; el combate termina cuando todos los enemigos han caído.

## Enemigos del MVP

| Enemigo | Cabeza | Torso | Piernas | Acciones |
| --- | ---: | ---: | ---: | --- |
| Zombi | 1 | 6 | 3 | **Ataque:** 2 de daño. **Lamento:** sin efecto. **Desgarro:** 2 de daño y aplica 2 acumulaciones de sangrado ([efectos-de-estado.md](efectos-de-estado.md)). |
| Guardia | 5 | 40 | 10 | **Tajo:** 4 de daño. **Destrozo:** 50% de probabilidad de causar 6 de daño; 50% de destruir las propias piernas del guardia. **Soborno:** retira al azar una carta del mazo de robo y reduce en 1 la siguiente mano del personaje afectado (roba 2 en vez de 3). La carta se muestra y vuelve al mazo al terminar el combate. Cada guardia puede robar hasta 3 cartas. Si no queda ninguna carta disponible después de reciclar el descarte, el guardia recibe **Ira**. |

Los enemigos de cada región, incluidos los que se suman a estos en Prisiones, están en [enemigos.md](enemigos.md). El jefe perseguidor, el Coloso, y los Pilares de contención de su sala tienen su propio documento: [jefe.md](jefe.md). Los pilares son estructuras: una sola parte, sin acciones y no cuentan para terminar el combate.

## Precisión y partes del cuerpo

- Atacar directamente a la cabeza normalmente requiere obtener **20** en una tirada de dado de 20 caras, una probabilidad de **1 entre 20**.
- Las armas de [precisión](cartas-y-equipo.md#familias) suman **+5 a la tirada** al apuntar a la cabeza: aciertan con un resultado de 15 o más (6 de 20 resultados posibles).
- Destruir las piernas elimina esta probabilidad y garantiza los ataques a la cabeza.
- Un ataque fallido a la cabeza no causa daño, pero la carta se gasta y su coste de hambre se paga igualmente. Los ataques al torso y a las piernas aciertan siempre.

## Turnos y acciones

- El combate alterna entre la **fase del jugador** y la **fase de los enemigos** hasta que uno de los bandos es derrotado.
- Al inicio de cada fase del jugador, se roban las cartas de los personajes ([cartas-y-equipo.md](cartas-y-equipo.md#robo-de-cartas)).
- Al jugar una carta, el jugador indica quién la utiliza y su objetivo. Esto permite, por ejemplo, que un personaje use comida sobre otro.
- No hay límite de cartas jugadas por fase: se pueden jugar todas las cartas de la mano. El jugador puede terminar su fase cuando quiera; las cartas no jugadas permanecen en la mano y, si se agotan, debe pasar a la fase enemiga.
- Al inicio de cada fase del jugador, cada enemigo elige al azar a su objetivo entre los personajes vivos y prepara su acción. El jugador ve la acción, pero no el objetivo, salvo que lo fije con [Feromonas](hechizos.md) o [Grito de guerra](habilidades.md). En la fase enemiga, los enemigos actúan de izquierda a derecha.
- En el MVP, cada enemigo elige una acción por fase enemiga: cada una de sus tres acciones tiene un **33%** de probabilidad y **Vacilación** tiene un **1%** (no hace nada).
- **Ira:** si un guardia no puede robar una carta, en su siguiente fase enemiga siempre usa **Cólera**, que inflige el doble de daño. Cólera tiene un **50%** de probabilidad de fallar. Para el MVP, su daño base es igual al de Tajo (4), por lo que causa 8 de daño si acierta (provisional).

## Ilusiones

- Las ilusiones aparecen siempre que se selecciona una carta de ataque de un personaje sin cordura: aparece una copia ilusoria de cada enemigo real, mezclada con ellos.
- **Enemigos con extremidades:** del Coloso solo se copian los tentáculos en pie, uno por cada uno. El cuerpo no se copia ni se mueve, así que atacarlo no tiene riesgo de dar a una ilusión. La semilla decide cuál de los dos tentáculos iguales es el real.
- Las estructuras, como los Pilares de contención, no se copian.
- Los enemigos ilusorios no atacan.
- Si el ataque apunta a una ilusión, falla y esa ilusión desaparece; como en cualquier fallo, la carta se gasta y su coste de hambre se paga.
- **Las ilusiones se comparten:** todos los personajes sin cordura ven las mismas copias en los mismos sitios, y la que uno desvanece desaparece para todos.
- Las ilusiones se ocultan si a ningún personaje sin cordura le quedan cartas de ataque que pueda usar o si se selecciona una carta de un personaje con cordura. Si se selecciona después otra carta de ataque de un personaje sin cordura, vuelven a aparecer.
- Una ilusión es una copia exacta del enemigo: muestra sus partes, su vida y su intención, y se puede apuntar a cualquiera de sus partes.
- La colocación de las ilusiones forma parte del estado del combate y se decide con la semilla, para que la partida sea reproducible. Se coloca al empezar cada fase del jugador, una sola para todo el grupo.
- Durante la fase, las ilusiones que quedan no se mueven: cuando una desaparece, el siguiente ataque de cualquier personaje sin cordura tiene más probabilidades de acertar. También desaparecen las copias de un enemigo derrotado.
