# Efectos de estado

Los efectos de estado son condiciones temporales sobre un personaje o un enemigo. Todos se describen con la misma ficha:

| Campo | Descripción |
| --- | --- |
| Acumulable | Si admite varias acumulaciones o solo está activo o inactivo. |
| Regla de acumulación | Qué ocurre al volver a aplicarlo: suma acumulaciones, renueva la duración o se queda con el valor mayor. Puede tener un máximo. |
| Momento de efecto | Cuándo actúa: al inicio de la fase del jugador, al recibir un golpe, al entrar en una sala… |
| Evolución | Cómo cambia con el tiempo: pierde acumulaciones por turno o por sala, empeora o se mantiene hasta que se cure. |
| Remedios | Qué lo reduce o elimina: el paso del tiempo, consumibles concretos, eventos u otros efectos. |
| Persistencia | Si termina con el combate o continúa durante la exploración. |

En la interfaz, cada efecto activo aparece junto al nombre del afectado con un icono y, si es acumulable o tiene duración, su número de acumulaciones o de turnos o salas restantes. Un tooltip explica qué hace y cómo se cura. Cuando un efecto aparece o empeora, su icono se resalta y el resaltado se desvanece; cuando termina, el icono se desvanece. Las cartas que resuelven un efecto muestran su icono y cuántas acumulaciones eliminan.

## Efectos definidos

| Efecto | Afecta a | Acumulación y evolución | Remedio | Persistencia |
| --- | --- | --- | --- | --- |
| Sangrado | Personaje | Acumulable: cada aplicación suma acumulaciones; Desgarro aplica 2. Al inicio de cada fase del jugador, y al entrar en cada sala durante la exploración, causa tanto daño como acumulaciones tenga y después pierde una. | Vendas | Combate y exploración |
| Desesperación → Locura → Pánico | Personaje | No acumulable: avanza un estado por sala sin cordura; tras Pánico, el personaje huye ([supervivencia.md](supervivencia.md#barras)). | Recuperar al menos 1 de cordura | Exploración y combate |
| Hambre | Personaje | No acumulable: activo mientras la barra de hambre está a cero; aplica sus penalizaciones ([supervivencia.md](supervivencia.md#barras)). | Comer: recuperar al menos 1 de hambre | Exploración y combate |
| Confuso | Personaje o enemigo | No acumulable: dura una ronda. Un integrante confuso no puede usar sus cartas en su siguiente fase del jugador; un enemigo confuso no actúa en su siguiente fase enemiga. | Termina solo al acabar esa fase | Combate |
| Huesos rotos | Personaje | No acumulable: al aplicarse, el personaje pierde de forma permanente un tercio de su vida máxima, redondeando hacia arriba. Volver a aplicarlo no tiene efecto. | No se cura | Permanente |
| Envenenado | Personaje | No acumulable: causa 2 de daño al inicio de cada fase del jugador. Fuera del combate no causa daño. | Antídoto | Sigue activo entre combates hasta curarlo |
| Gangrena | Personaje | No acumulable: al inicio de cada fase del jugador, el personaje pierde 1 de vida actual y 1 de vida máxima; el máximo no baja de 1, pero el daño puede matarlo. Fuera del combate no quita más. | Hierba verde, que devuelve toda la vida máxima que quitó | Combate y exploración |
| Ceguera | Personaje | No acumulable: cada ataque del personaje tiene un 50% de probabilidad de fallar. | No tiene remedio | Permanente |
| Quemadura | Personaje | No acumulable: causa de 1 a 3 de daño al inicio de cada fase enemiga. | Agua | Termina al acabar el combate |
| Paralizado | Personaje | No acumulable: el personaje no puede jugar cartas. | — | Termina al acabar el combate |
| Armadura | Personaje | Acumulable: cada carta de reducción directa suma puntos. Absorbe daño golpe a golpe y pierde tantos puntos como daño absorbe. | — | Caduca al final de la fase enemiga |
| Cargas de bloqueo | Personaje | Acumulable: cada carta de reducción porcentual suma cargas. Cada golpe recibido aplica la reducción y gasta una carga. | — | Caduca al final de la fase enemiga |
| Apuntando | Personaje | No acumulable: +7 al apuntar a la cabeza con cualquier arma, por Puntería ([habilidades.md](habilidades.md)). | — | Caduca al final de la fase enemiga |
| Provocación | Personaje | No acumulable: los enemigos dirigen sus acciones contra él, por Feromonas ([hechizos.md](hechizos.md)) o Grito de guerra ([habilidades.md](habilidades.md)). Solo lo tiene un integrante a la vez. | — | Caduca al final de la fase enemiga |
| Postura defensiva | Personaje | No acumulable: indica que sus defensas ya se han duplicado esta ronda ([habilidades.md](habilidades.md)). | — | Caduca al final de la fase enemiga |
| Contraataque | Personaje | No acumulable: devuelve cada golpe de un enemigo a su torso, con el daño anterior a las defensas ([habilidades.md](habilidades.md)). | — | Caduca al final de la fase enemiga |
| Esquiva | Personaje | Acumulable: cada acumulación evita un golpe entero, antes que las demás defensas ([habilidades.md](habilidades.md)). | — | Caduca al final de la fase enemiga |
| Armadura mental | Personaje | Acumulable: cada carta suma puntos. Absorbe la cordura que quitan los enemigos y pierde tantos puntos como absorbe ([cartas-y-equipo.md](cartas-y-equipo.md#bloqueo)). | — | Caduca al final de la fase enemiga |
| Casco firme | Personaje | No acumulable: no puede quedar Confuso, por el Casco de acero. | — | Caduca al final de la fase enemiga |
| Soborno | Personaje | Reduce en 1 la siguiente mano. | Se gasta al robar | Combate |
| Ira | Enemigo con acción de Ira | Su siguiente acción es la de Ira (Cólera en el guardia). | Se gasta al actuar | Combate |
| Oculto | Enemigo | No acumulable: cada ataque contra él tiene un 50% de probabilidad de fallar, con su moneda. El Acechante en las sombras empieza el combate oculto y vuelve a ocultarse con una acción. | Se pierde al atacar | Combate |

### En los enemigos

Las armas y los hechizos del grupo pueden causar estos estados ([cartas-y-equipo.md](cartas-y-equipo.md#armas), [hechizos.md](hechizos.md)). Cada estado actúa sobre la **parte del cuerpo golpeada**, y cada parte lleva los suyos por separado. Duran hasta el final del combate y no afectan a las estructuras. Una parte destruida no los sufre, tampoco la que destruye el propio golpe (valores provisionales):

| Efecto | En un enemigo |
| --- | --- |
| Sangrado | Acumulable. Al inicio de cada fase enemiga, la parte recibe tanto daño como acumulaciones tenga y después pierde una. |
| Envenenado | No acumulable en la misma parte. 2 de daño a la parte al inicio de cada fase enemiga. |
| Gangrena | No acumulable en la misma parte. La parte pierde 1 de vida actual y 1 de vida máxima al inicio de cada fase enemiga. El máximo no baja de 1. |
| Quemadura | No acumulable en la misma parte. De 1 a 3 de daño a la parte al inicio de cada fase enemiga. |
| Confuso | Afecta al enemigo entero, sea cual sea la parte golpeada: pierde su siguiente acción. No afecta a quien no tiene acciones, como el cuerpo del Coloso. |
| Ceguera | Afecta al enemigo entero, como Confuso. No acumulable: cada acción contra un integrante, también un robo, tiene un 50% de probabilidad de fallar, con su moneda y aparte de su propio fallo. Las que afectan a todo el grupo no fallan. |

- El sangrado, el veneno, la Gangrena y la Quemadura pueden destruir una parte, con las mismas consecuencias que un golpe: sin piernas, la cabeza queda expuesta, y sin cabeza o torso el enemigo es derrotado y suelta su botín como siempre. También pueden cortar un tentáculo del Coloso, que se regenera sin estados.

**Fuera de combate los efectos de estado no matan:** dejan al personaje como mínimo a 1 de vida. Solo el hambre puede matar durante la exploración ([supervivencia.md](supervivencia.md)).

Las reglas de armadura y cargas, y su orden de aplicación, están en [cartas-y-equipo.md](cartas-y-equipo.md#bloqueo).

**Por definir:** si las Vendas eliminan todas las acumulaciones de sangrado o solo algunas; qué eventos aplican efectos de estado (hoy los aplican los enemigos de [enemigos.md](enemigos.md), los tentáculos del Coloso de [jefe.md](jefe.md#el-coloso) y, a los enemigos, las armas); qué aplica Paralizado, que no usa ningún enemigo; y si los enemigos pueden sufrir otros estados además de los de arriba y Oculto.
