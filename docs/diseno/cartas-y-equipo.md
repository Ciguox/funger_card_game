# Cartas y recursos

La presentación de la mano está en [../interfaz/combate.md](../interfaz/combate.md) y la del inventario en [../interfaz/inventario.md](../interfaz/inventario.md).

## Tipos de carta

- **Ataque:** las cartas de ataque no consumibles cuestan hambre, **de 1 a 3** según el arma. Si a quien ataca le queda algo de hambre, pero menos que el coste, paga la que tenga; las penalizaciones solo se aplican si ya estaba a cero ([supervivencia.md](supervivencia.md#barras)).
- **Hechizo:** sería un ataque que consume cordura, pero se deja fuera del MVP.
- **Bloqueo:** no consume recursos. Ver [Bloqueo](#bloqueo).
- **Consumible:** produce efectos variados, como recuperar cordura, hambre o vida, o realizar ataques adicionales.

## Bloqueo

El bloqueo protege durante varios golpes y se va desgastando según su tipo:

- **Reducción directa → Armadura.** La carta da puntos de armadura, que absorben daño golpe a golpe hasta agotarse. Las cartas jugadas se suman. Por ejemplo, con 4 de armadura un golpe de 3 se anula y deja 1 punto; el siguiente golpe de 3 causa 2 de daño.
- **Reducción porcentual → Cargas.** La carta reduce el daño de los próximos golpes, y cada golpe gasta una carga. Jugar varias cartas suma cargas, pero no acumula el porcentaje.
- La armadura y las cargas que no se usen caducan al final de la fase enemiga.
- En cada golpe, las defensas se aplican en este orden: primero una carga de reducción porcentual (truncando el resultado hacia abajo) y después la armadura absorbe lo que pueda. El daño recibido no puede ser inferior a cero.

## Robo de cartas

- Cada personaje tiene su propio mazo, con un máximo de **15 cartas**.
- Los mazos de cada personaje se mezclan por separado. Al inicio de cada fase del jugador, cada personaje roba hasta **tres cartas** de su propio mazo; si su mazo contiene menos de tres, roba las disponibles.
- Las cartas robadas forman una mano común para el jugador. Por tanto, más personajes vivos implican más cartas en la mano.
- Las cartas jugadas van al mazo de descartes. Cuando se agota el mazo de robo, se baraja el descarte para formar uno nuevo. Las cartas consumibles desaparecen al usarse.
- Si el mazo de robo no tiene cartas suficientes para completar una mano de tres, pero quedan cartas en el descarte, se baraja el descarte y se roban las restantes. Si el mazo completo tiene menos de tres cartas, se roban las disponibles.
- Al terminar el combate, todas las cartas no consumidas vuelven al mazo del personaje. Las cartas consumidas desaparecen.

## Inventario y equipamiento

- Los consumibles se guardan en el inventario general y se pueden equipar para un combate. Una vez equipados, cuentan para el límite de **15 cartas** del personaje.
- El inventario admite hasta **99 cartas**; cada copia de equipo cuenta como una carta.
- Las cartas consumibles de recuperación no se pueden usar si el integrante elegido ya está al máximo del recurso y el efecto no elimina sangrado. Esta condición se aplica tanto en exploración como en combate.
- El equipamiento define el efecto de las cartas de ataque y bloqueo y cuántas copias puede aportar al mazo. Mientras una pieza de equipo siga equipada, debe conservar al menos una copia de sus cartas; al retirar todas, se desequipa y vuelve al inventario general.

## Equipamiento

| Equipamiento | Efecto | Copias máximas por mazo |
| --- | --- | ---: |
| Espada corta | Ataque de 4 de daño | 3 |
| Bloqueo inicial | 2 cargas: reduce a la mitad el daño de los dos próximos golpes (provisional) | 3 |
| Espada larga | Ataque de 6 de daño | 4 |
| Escudo | 4 puntos de armadura (provisional) | 4 |

La Espada larga y el Escudo se consiguen en la Armería y en el botín de varios enemigos ([mazmorra.md](mazmorra.md)).

**Copias:** al encontrar una pieza de equipo se reciben todas las copias que admite un mazo, venga de un evento, del botín o de un personaje. Si no caben todas en el inventario, no se puede recoger; las del botín se pueden repartir.

### Armas

Salvo que se indique otra cosa, salen en cualquier [Cofre](mazmorra.md#cofres). Todos los valores son provisionales: se ajustarán cuando esté el resto de objetos. Los estados se describen en [efectos-de-estado.md](efectos-de-estado.md#en-los-enemigos).

| Arma | Daño | Hambre | Copias | Efecto |
| --- | ---: | ---: | ---: | --- |
| Lanza | 8 | 2 | 4 | Exclusiva |
| Maza de hierro | 5 | 1 | 4 | 25% de dejar Confuso |
| Arco corto | 2 | 1 | 3 | +5 a la tirada al apuntar a la cabeza |
| Cimitarra | 6 | 1 | 2 | 2 de sangrado |
| Cuchillo de carnicero | 4 | 1 | 3 | 50% de causar Gangrena |
| Lucero del Alba | 6 | 1 | 2 | 3 de sangrado |
| Tijeras de hueso | 12 | 2 | 2 | 50% de fallar |
| Hacha | 5 | 1 | 2 | — |
| Dientes de tiburón | 8 | 2 | 1 | 3 de sangrado |
| Lanza ritual | 8 | 2 | 4 | Exclusiva. Causa Envenenado |
| Hoz de guerra | 3 | 1 | 3 | Golpea también otras dos partes al azar |
| Espada del Este | 6–12 | 2 | 2 | Daño al azar, todos los valores con la misma probabilidad |
| Brazo esquelético | 2 | 1 | 2 | Su dueño roba una carta de su mazo, acierte o no |
| Espada cruda | 5 | 2 | 3 | 2 de sangrado |
| Espadón (Claymore) | 10 | 2 | 2 | Solo en los cofres del Laboratorio |
| Pecado Azul | 12 | 3 | 1 | Solo en su evento de las Minas |
| Lanza Sergal | 8 | 2 | 4 | Exclusiva. Causa Gangrena. Solo al traicionar al Héroe en El núcleo |
| Miasma | 10 | 3 | 1 | Al acertar, quien la usa recupera 2 de vida. Solo en su evento de El núcleo |

- **Exclusiva:** el mazo no puede llevar ningún otro ataque de equipo, ni otra lanza distinta. Los ataques consumibles, como la Daga, sí caben. Para equiparla hay que retirar antes las demás armas.
- Los efectos solo se aplican si el ataque acierta, salvo el robo del Brazo esquelético.
- **Hoz de guerra:** las otras dos partes pueden ser de cualquier enemigo en pie. No elige una cabeza mientras ese enemigo conserve las piernas. Si el golpe elegido falla por la tirada de la cabeza, los otros dos se resuelven igualmente.

El primer personaje empieza con **3 cartas de espada corta**, **3 cartas de bloqueo inicial**, **2 cervezas** y **2 patatas** equipadas para el combate: **10 cartas** en total.

## Consumibles

| Consumible | Efecto |
| --- | --- |
| Cerveza | Recupera 2 de cordura |
| Vino | Recupera 4 de cordura |
| Whisky | Recupera 6 de cordura |
| Patata | Recupera 2 de hambre |
| Carne (cecina) | Recupera 4 de hambre |
| Guiso | Recupera 6 de hambre |
| Vendas | Recupera 2 de vida actual y elimina el sangrado |
| Antídoto | Cura Envenenado |
| Hierba verde | Cura Gangrena y devuelve los 3 puntos de vida máxima que quitó |
| Agua | Cura Quemadura |
| Daga | Ataque consumible de 5 de daño; +10 a la tirada al apuntar a la cabeza |

Los consumibles son objetos de un solo uso; la vida máxima no se puede recuperar, salvo la que quita la Gangrena. Los efectos de estado que cura cada consumible están en [efectos-de-estado.md](efectos-de-estado.md). El **Agua** solo se encuentra en la Espesura, en el Lago natural ([mazmorra.md](mazmorra.md#resto-de-regiones)): ni los alijos, ni las despensas, ni los enemigos la dan. El mapa de prueba incluye **tres cartas de cada tipo de consumible**; en las partidas normales no hay límite por tipo.
