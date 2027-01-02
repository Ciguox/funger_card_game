# Interfaz de combate

Las reglas que representa esta pantalla están en [../diseno/combate.md](../diseno/combate.md), [../diseno/cartas-y-equipo.md](../diseno/cartas-y-equipo.md) y [../diseno/efectos-de-estado.md](../diseno/efectos-de-estado.md).

## Disposición

- En la parte superior, en una fila compacta: la ronda a la izquierda y el piso y el tipo de sala en el centro. Los enemigos y la party no llevan título ni recuento: se ven.
- Los enemigos están de pie en la sala, grandes y sin ficha ni marco, sobre la escena de la región y en una fila centrada, al estilo de *Fear & Hunger*. Encima de cada uno solo se ven su nombre y su intención. Se apunta directamente sobre su cuerpo, dividido de arriba abajo en cabeza, torso y piernas.
- **La vida de un enemigo no está a la vista.** La de sus partes aparece al pasar el ratón por él, al enfocarlo con el teclado o al arrastrar una carta encima. En pantallas táctiles, al elegir una carta de ataque. Las estructuras, como los Pilares de contención, tienen una sola parte («Integridad»).
- La ilustración tiene una capa por parte del cuerpo: la parte a la que se apunta se resalta, la que recibe un golpe parpadea y la destruida desaparece. El torso queda siempre detrás de las piernas y la cabeza, también resaltado, para que no se vean sus muñones. Mientras un enemigo no tenga arte, se ve su emoji.
- **El Coloso es una sola figura** con sus cuatro tentáculos, que se apuntan por separado igual que el cuerpo. Junto a cada uno se lee su ataque preparado o, con un reloj (⏳), los turnos que le faltan para atacar. Al cortarlo desaparece de la figura y se leen los turnos que le faltan para volver (♻️). Con ratón solo se ve la vida de la parte señalada, para no tapar la figura.
- Entre la party y la mano, un botón permite [mirar atrás](exploracion.md#mirar-atrás). Cuando [el jefe alcanza al grupo](exploracion.md#el-jefe-alcanza-al-grupo), el pie de la pantalla lo recuerda. En la sala del jefe recuerda que solo cae al destruir su cuerpo y que romper los pilares desata la Purga.
- La party muestra cuatro espacios; los vacíos se indican solo con un icono. Exploración y combate reutilizan el mismo componente de tarjeta de party, con el retrato a la izquierda del nombre y las barras de vida, hambre y cordura. El retrato ilustrado ocupa el alto de la tarjeta; sin ilustración se ve un emoji.
- **Los cuatro espacios ocupan siempre una sola fila**, también en móvil y en ventanas verticales, para dejar sitio a la mano. Al estrecharse, las tarjetas reducen el retrato y las barras; en móvil, el retrato pasa arriba, con los efectos de estado encima.
- Los accesorios de cada integrante se ven junto a su nombre, antes de sus estados, con un icono y un tooltip.
- Los efectos de estado se indican junto al nombre con un icono, su número y un tooltip. Las defensas activas se muestran con su valor (por ejemplo, 🛡 4 de armadura y 25% ×2 cargas), que baja con cada golpe recibido.
- Un compañero ocupa un espacio como cualquier integrante y solo muestra las barras que tiene.
- Los estados de un enemigo que actúan sobre una parte se ven siempre junto a ella; los que afectan al enemigo entero, como Confuso, junto a su nombre. Los de un tentáculo del Coloso se ven todos en él.
- **Gangrena:** la vida máxima que ha quitado se ve como un tramo morado sobre el final de la barra de vida, que crece conforme el máximo baja. La barra conserva su tamaño. Vale para los integrantes y para cada parte de un enemigo.

## Intenciones enemigas

- La acción preparada de cada enemigo se identifica con un emoji. Al pasar el cursor sobre el emoji, o al enfocarlo con teclado, un tooltip explica el ataque o efecto. No se muestra el objetivo.
- Cada acción enemiga muestra un toast sobre su tarjeta, en orden y con una animación breve.
- Un enemigo con Ira queda rodeado de un resplandor rojo.

## Mano

- La mano común ocupa el tercio inferior de la pantalla.
- Las cartas tienen tamaño fijo e incluyen una zona de ilustración, que durante el prototipo puede representarse con un emoji. En las cartas de ataque, el daño aparece en la esquina superior izquierda, el coste en la esquina superior derecha y el nombre entre ambos; las demás solo llevan el nombre arriba. El tipo, o la familia si es un arma, se lee en el pie, con «1 uso» si es una carta de un compañero y con el dueño cuando se mezclan cartas de varios.
- **Hechizos:** su coste se ve en cordura o en vida. Invocar elemental se usa sobre quien lo lanza, y con Nigromancia solo se puede apuntar a los no muertos. Susurros curativos se usa sobre cualquier herido y cura a todos. Si no se puede pagar, la carta se ve bloqueada y explica por qué.
- **Habilidades:** solo se puede elegir a quien le sirvan: Postura defensiva, a quien tenga defensas sin duplicar; Ataque rápido, Grito de guerra, Puntería, En guardia y Sprintar, a su dueño; Robar, a los enemigos con botín; Patada baja, a las piernas de un enemigo.
- **Cartas que viajan:** el botín robado sale del enemigo: una copia llega a la mano y las demás vuelan al descarte, una tras otra. Con En guardia, toda la mano vuela al descarte antes de robar. Una carta de una vez por combate va a Consumidas y lo indica en el pie.
- Las cartas se muestran centradas, una junto a otra y sin barra de desplazamiento mientras quepan en el ancho disponible. Cuando la mano excede ese espacio, se solapan proporcionalmente al número de cartas y al espacio; siguen pudiéndose seleccionar y arrastrar.
- Los botones de **Robo**, **Descarte** y, si corresponde, **Consumidas** flanquean la mano: Robo a la izquierda; Descarte y Consumidas a la derecha, apilados junto a **Terminar fase**. Las cartas se centran en el espacio restante. Cada botón abre una vista de las cartas de esa zona, con su cantidad; la vista se cierra con la X, con Esc o al pulsar fuera de ella.
- No se muestra un panel de registro de acciones de combate.
- **Tiradas visibles:** las tiradas que deciden un resultado (la tirada de 20 caras al apuntar a la cabeza, el 50% de la Ceguera, los fallos de Cólera y Sobrecarga y las probabilidades de Destrozo y Constricción y el daño de la Espada del Este) se muestran siempre, con animaciones propias que enseñan el resultado y si acierta o falla. Aparecen sobre quien tira, sea un integrante o un enemigo, son breves y no se pueden saltar:
  - **Dado:** la tirada de 20 caras es un d20 dorado que gira unos 0,6 s y se detiene en el resultado; debajo, el resultado con el modificador (las armas de precisión) y «Acierta» o «Falla».
  - **Moneda:** cada tirada del 50% es una moneda que se lanza al aire y cae en cara (☀) o cruz (☾). Si decide un acierto (Ceguera, Cólera, Sobrecarga), cara es «Acierta» y cruz «Falla»; si elige entre dos efectos (Destrozo, Constricción, Espada del Este), se lee «Cara» o «Cruz».
  - **Duración:** el giro sigue la velocidad de animación de los ajustes y el resultado queda a la vista 0,6 s más. Mientras dura la tirada de un integrante no se puede jugar: la carta viaja al descarte a la vez que gira la tirada y su efecto se aplica al terminar; la moneda de un enemigo sale con su aviso y el aviso aparece al caer la moneda.
  - **Por definir:** cómo se muestran las probabilidades distintas del 50%, que ahora no tiene ninguna acción.

## Selección de objetivo

- Al seleccionar una carta, una flecha visual indica quién la usa y hacia qué objetivo.
- Al seleccionar una carta válida, los objetivos se marcan con un borde dorado oscuro que se ilumina al pasar el cursor; se elige haciendo clic directamente en la parte o el personaje.
- Las cartas también se pueden arrastrar desde la mano: al pasar sobre una parte del enemigo o un personaje válido, el objetivo se resalta con borde dorado y al soltar se ejecuta la carta. Los bloqueos y consumibles se sueltan sobre el personaje objetivo.
- Las cartas de un integrante que no puede usarlas (Confuso, Paralizado) se ven apagadas: no se eligen ni se arrastran y, al pulsarlas, se lee el motivo. Si un intento se rechaza por otra razón, el motivo sustituye a la indicación de elegir objetivo.
- La carta jugada viaja al Descarte (o a Consumidas) desde donde se soltó; si se jugó con clic, desde su sitio en la mano.

## Ilusiones

Al aparecer las ilusiones, las copias se deslizan, se separan, se agrupan en el centro y se distribuyen de forma equidistante por el área enemiga. Al desaparecer, los enemigos reales vuelven a sus posiciones.

Siguen a la vista entre un ataque y el siguiente, sin repetir su aparición ni cambiar al pasar de un personaje sin cordura a otro. Se ocultan cuando no queda ningún ataque suyo por usar, se cancela la selección, se elige una carta de alguien con cordura o termina la fase.

Con el Coloso no se mueve nadie: por cada tentáculo en pie aparece otro igual detrás del cuerpo, girado 45° en torno a él, de modo que los ocho quedan repartidos. El de atrás puede ser la copia o el real. Las copias de atrás giran y se aclaran al aparecer y hacen lo contrario al desaparecer, tanto al desvanecerse una como al ocultarse todas. Mientras se ven, los ataques se indican solo con su icono.

## Botín y final

- Al derrotar un enemigo con pool de botín, la carta pasa a la mano común y se abre un modal: «El [enemigo] derrotado ha dejado caer [carta]. ¿Quién lo toma?». El equipo indica cuántas copias son: quien lo recibe se queda con todas las que le caben y, si sobran, se vuelve a preguntar por ellas. El jugador puede asignarla a un integrante vivo, incorporándola a su mano y mazo, o guardarla en el inventario general. Si todos los mazos están llenos y el inventario también, puede dejarla en la sala.
- Al morir un integrante, su ficha y sus cartas de la mano se apagan y se desvanecen; después se retiran y el resto de fichas y cartas se desliza para ocupar el hueco.
- Al ganar o morir en combate, se abre un modal que solo lleva **Victoria** o **Has muerto** y una acción para volver a exploración.
