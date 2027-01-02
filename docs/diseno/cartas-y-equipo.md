# Cartas y recursos

La presentación de la mano está en [../interfaz/combate.md](../interfaz/combate.md) y la del inventario en [../interfaz/inventario.md](../interfaz/inventario.md).

## Tipos de carta

- **Ataque:** las cartas de ataque no consumibles cuestan hambre, **de 1 a 3** según el arma. Si a quien ataca le queda algo de hambre, pero menos que el coste, paga la que tenga; las penalizaciones solo se aplican si ya estaba a cero ([supervivencia.md](supervivencia.md#barras)).
- **Hechizo:** consume cordura o vida. Ver [hechizos.md](hechizos.md).
- **Habilidad:** maniobras de combate, casi todas sin coste. Ver [habilidades.md](habilidades.md).
- **Bloqueo:** no consume recursos. Ver [Bloqueo](#bloqueo).
- **Consumible:** produce efectos variados, como recuperar cordura, hambre o vida, o realizar ataques adicionales.

## Bloqueo

El bloqueo protege durante varios golpes y se va desgastando según su tipo:

- **Reducción directa → Armadura.** La carta da puntos de armadura, que absorben daño golpe a golpe hasta agotarse. Las cartas jugadas se suman. Por ejemplo, con 4 de armadura un golpe de 3 se anula y deja 1 punto; el siguiente golpe de 3 causa 2 de daño.
- **Reducción porcentual → Cargas.** La carta reduce el daño de los próximos golpes, y cada golpe gasta una carga. Jugar varias cartas suma cargas, pero no acumula el porcentaje.
- **Armadura mental.** Puntos que absorben la cordura que quitan los enemigos, hasta agotarse. Las cartas jugadas se suman. No reduce el coste de los hechizos, los rituales ni el desgaste, y Postura defensiva no la duplica.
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
- El equipamiento define el efecto de las cartas de ataque y bloqueo y cuántas copias puede aportar al mazo. Las copias de una pieza van siempre juntas: al darla, guardarla o pasarla a otro integrante se mueven todas.
- **Copias desactivadas:** si al recibir un equipo no caben todas sus copias en el mazo, las que sobran llegan desactivadas, y se activan solas en cuanto queda sitio. Una copia desactivada es de su dueño, pero no se roba ni cuenta para el límite de **15 cartas**. Sí cuenta para el límite de copias, para las armas exclusivas, el Altar y la puntuación. Activarlas y desactivarlas a mano está programado, pero **desactivado por ahora**. Los consumibles no se desactivan: necesitan sitio y se pueden devolver al inventario.
- **Permanentes:** los [hechizos](hechizos.md), las [habilidades](habilidades.md) y la Armadura de la penitencia no se pueden quitar a quien los recibe: ni guardarlos, ni pasarlos a otro, ni quemarlos en el Altar. Mientras están en el inventario se mueven como cualquier otra carta.

## Equipamiento

| Equipamiento | Efecto | Copias máximas por mazo |
| --- | --- | ---: |
| Espada corta | Espada. Ataque de 4 de daño | 3 |
| Bloqueo inicial | 2 cargas: reduce un 25% el daño de los dos próximos golpes (provisional) | 3 |
| Espada larga | Espada. Ataque de 6 de daño y 1 de sangrado | 4 |

La Espada larga se consigue en la Armería y en el botín de varios enemigos ([mazmorra.md](mazmorra.md)).

**Copias:** al encontrar una pieza de equipo se reciben todas las copias que admite un mazo, venga de un evento, del botín o de un personaje. Si no caben todas en el inventario, no se puede recoger; las del botín se pueden repartir.

### Protecciones

Cartas de bloqueo que se pueden usar sobre cualquier integrante. Duran hasta el final de la fase enemiga. Valores provisionales.

| Protección | Efecto | Copias | Armería |
| --- | --- | ---: | --- |
| Túnica de tela | 2 de armadura y 1 de armadura mental | 3 | Sí |
| Tapetes de tela | 3 de armadura | 4 | Sí |
| Escudo de madera | 4 de armadura | 4 | Sí |
| Casco de cuero | 4 de armadura | 2 | Sí |
| Armadura de cuero | 5 de armadura | 3 | Sí |
| Gabardina | 4 de armadura y 1 de armadura mental | 2 | No |
| Escudo de hierro | 6 de armadura | 3 | No |
| Capucha de cota de malla | 7 de armadura | 2 | No |
| Casco de acero | 7 de armadura y evita quedar Confuso | 1 | No |
| Armadura de acero | 4 de armadura y 2 cargas del 25% | 2 | No |
| Collar del devoraalmas | 2 de armadura mental | 2 | No |

Todas salen también en el botín de algunos enemigos, salvo los Tapetes, que solo lleva el Sectario Búho ([enemigos.md](enemigos.md), [mazmorra.md](mazmorra.md)).

### Accesorios y almas

Objetos con un efecto permanente que no van al mazo ni cuentan para sus 15 cartas. Cada integrante tiene **dos huecos en total**, a repartir entre accesorios y almas, y no puede llevar dos iguales. Se ponen y se quitan fuera de combate, como el resto del equipo y salvo la Armadura de la penitencia, y los [compañeros](hechizos.md#compañeros) no los usan. Hay una copia de cada uno y salen en los [Cofres](mazmorra.md#cofres), salvo la Muñeca extraña. Cuentan como equipo en el inventario, el Altar y la puntuación, y se pierden con su dueño. Valores provisionales.

| Accesorio | Efecto |
| --- | --- |
| Gafas | Repite una vez cada tirada fallida para acertar un ataque: el d20 de la cabeza y las monedas de la Ceguera, de un enemigo oculto o del arma |
| Brazales | Los enemigos no le pueden robar cartas. +2 de vida máxima |
| Perneras | Evitan Huesos rotos. +2 de vida máxima |
| Anillo de la sangre quieta | Evita Sangrado. +2 de vida y +2 de cordura máximas |
| Anillo de Espinas | Evita Envenenado. +2 de vida máxima |
| Anillo de la ira | Recupera 1 de vida con su primer ataque acertado de cada ronda |
| Piedra de mago | No pierde cordura por el desgaste de las salas. En combate recupera 1 al empezar cada ronda, desde la segunda |
| Talismán del observador | Sin cordura no pasa de Desesperación, así que nunca huye. +2 de cordura máxima |
| Corona de piedra | Los Habitantes de las Cuevas no lo atacan. 1 de armadura mental al empezar cada ronda |
| Armadura de la penitencia | Recibe la mitad de daño de cada golpe. Evita Huesos rotos, Gangrena y Ceguera. Pierde 1 de vida al empezar cada ronda, desde la segunda, y puede morir por ello. No puede pagar un círculo ritual. **No se puede quitar** |

- «Evita» impide sufrir el estado, pero no cura el que ya se tenga.
- Ponerse un accesorio sube el máximo de la barra, no lo que queda en ella. Al quitárselo, lo actual baja al nuevo máximo, que no queda por debajo de 1.
- **Corona de piedra:** si no queda nadie más a quien atacar, el Habitante pierde las acciones que necesitan objetivo. Una Provocación sí lo atrae.

**Muñeca extraña:** otro accesorio, que solo se encuentra en las [Celdas](mazmorra.md#prisiones-activa) de Prisiones. El jugador solo lee «Un recuerdo muy especial». Cuando aparece el Coloso, al alcanzar al grupo o en su sala, la Muñeca deja su hueco y se convierte en **tres consumibles Recuerdo especial**, que se mezclan en el mazo de robo de su dueño aunque pase de 15 cartas. Cada uno hace que el Coloso pierda los ataques que preparaba esa ronda; no se puede usar otro hasta que vuelva a preparar alguno.

#### Almas

Ocupan los mismos huecos que los accesorios y se cambian igual; se pueden llevar dos. Se muestran como gemas, cada una de un color. Hay una copia de cada una y salen en la [Piedra de alma](mazmorra.md#piedra-de-alma). Valores provisionales.

| Alma | Efecto |
| --- | --- |
| Culebra de Aguas Claras | Al ponérsela cura Quemadura, Sangrado y Gangrena. Los evita, y también Huesos rotos |
| Cuervo Castigador | Cada ataque, sea arma, hechizo o habilidad, hace de 1 a 3 de daño más, al azar, solo en la parte elegida |
| Shakespeare | Recibe un 25% menos de daño de cada golpe |
| Bruja negra | Sus ataques con armas causan Envenenado en cada parte golpeada |

Lo que reduce el daño de un golpe, como Shakespeare o la Armadura de la penitencia, se aplica antes que las defensas, truncando. Sin daño mínimo: un golpe de 1 queda en 0, y las defensas pueden bloquear un ataque entero.

### Armas

Salvo que se indique otra cosa, salen en cualquier [Cofre](mazmorra.md#cofres). Todos los valores son provisionales: se ajustarán cuando esté el resto de objetos. Los estados se describen en [efectos-de-estado.md](efectos-de-estado.md#en-los-enemigos).

| Arma | Familia | Daño | Hambre | Copias | Efecto |
| --- | --- | ---: | ---: | ---: | --- |
| Cimitarra | Espada | 6 | 1 | 2 | 2 de sangrado |
| Espada cruda | Espada | 5 | 1 | 3 | 2 de sangrado |
| Cuchillo de carnicero | Espada | 4 | 1 | 3 | 1 de sangrado y 50% de causar Gangrena |
| Hoz de guerra | Espada | 3 | 1 | 3 | 1 de sangrado. Golpea también otras dos partes al azar |
| Dientes de tiburón | Espada | 8 | 2 | 1 | 3 de sangrado |
| Tijeras de hueso | Espada | 16 | 2 | 2 | 2 de sangrado. 50% de fallar |
| Espada del Este | Espada | 6 o 12 | 2 | 2 | 2 de sangrado. Una moneda decide el daño: 12 con cara y 6 con cruz |
| Espadón (Claymore) | Espada | 10 | 2 | 2 | 2 de sangrado. Solo en los cofres del Laboratorio |
| Pecado Azul | Espada | 12 | 3 | 1 | 3 de sangrado. Solo en su evento de las Minas |
| Miasma | Espada | 10 | 3 | 1 | 2 de sangrado. Al acertar, quien la usa recupera 2 de vida. Solo en su evento de El núcleo |
| Maza de hierro | Maza | 5 | 1 | 4 | 25% de dejar Confuso |
| Lucero del Alba | Maza | 6 | 1 | 2 | 25% de dejar Confuso |
| Hacha | Maza | 5 | 1 | 2 | 35% de dejar Confuso |
| Brazo esquelético | Maza | 2 | 1 | 2 | 10% de dejar Confuso. Su dueño roba una carta de su mazo, acierte o no |
| Arco corto | Precisión | 2 | 1 | 3 | — |
| Lanza | Precisión | 8 | 2 | 4 | Exclusiva |
| Lanza ritual | Precisión | 8 | 2 | 4 | Exclusiva. Causa Envenenado |
| Lanza Sergal | Precisión | 12 | 2 | 4 | Exclusiva. Causa Gangrena. Solo al traicionar al Héroe en El núcleo |

- **Exclusiva:** el mazo no puede llevar ningún otro ataque de equipo, ni otra lanza distinta. Los ataques consumibles, como la Daga, los hechizos y las habilidades sí caben. Para equiparla hay que retirar antes las demás armas.
- Los efectos solo se aplican si el ataque acierta, salvo el robo del Brazo esquelético.
- **Hoz de guerra:** las otras dos partes pueden ser de cualquier enemigo en pie. No elige una cabeza mientras ese enemigo conserve las piernas. Si el golpe elegido falla por la tirada de la cabeza, los otros dos se resuelven igualmente.

#### Familias

Cada arma pertenece a una familia, que se lee en el pie de la carta. El reparto de armas y los valores son provisionales.

| Familia | Rasgo |
| --- | --- |
| Espada | Causa sangrado. La Espada corta es la excepción: no tiene efecto. |
| Maza | Puede dejar Confuso. |
| Precisión | +5 a la tirada al apuntar a la cabeza. Incluye arcos, lanzas y dagas. |

**Ataque sin arma:** 3 de daño y 1 de hambre, sin familia. Cada copia puede ser consumible o no. Hoy solo la dan los [compañeros](hechizos.md#compañeros), consumible.

**Por definir:** qué significa que un arma sea de una o de dos manos. Hoy no cambia nada: solo las lanzas tienen una restricción, la de ser exclusivas.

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
| Hierba verde | Cura Gangrena y devuelve la vida máxima que quitó |
| Agua | Cura Quemadura |
| Daga | Precisión. Ataque consumible de 5 de daño |

Los consumibles son objetos de un solo uso; la vida máxima no se puede recuperar, salvo la que quita la Gangrena. Los efectos de estado que cura cada consumible están en [efectos-de-estado.md](efectos-de-estado.md). El **Agua** solo se encuentra en la Espesura, en el Lago natural ([mazmorra.md](mazmorra.md#resto-de-regiones)): ni los alijos, ni las despensas, ni los enemigos la dan. El mapa de prueba incluye **tres cartas de cada tipo de consumible**; en las partidas normales no hay límite por tipo.
