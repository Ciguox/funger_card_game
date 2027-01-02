# Interfaz de exploración

Las reglas de la mazmorra están en [../diseno/mazmorra.md](../diseno/mazmorra.md).

## Objetivo visual

- La presentación final de la exploración debe ser en **primera persona**: el jugador ve la sala como un espacio y elige entre puertas o pasillos visibles. El mapa de nodos es una herramienta provisional de navegación y no sustituye ese objetivo.
- Para el MVP, se recomienda representar el entorno con ilustraciones 2D por capas y transiciones CSS, en lugar de crear un entorno 3D completo.

## Mirar atrás

Sustituye a cualquier contador: es la forma de saber lo cerca que está el jefe ([../diseno/jefe.md](../diseno/jefe.md)).

- Un botón destacado, **Mirar atrás**, va centrado sobre el borde entre la party y la mano, en la exploración y en el combate. Se solapa con ambas para no alargar la pantalla. En este solo se puede usar durante la fase del jugador. En el simulador solo aparece contra el Coloso.
- El botón tiembla ligeramente cuando el jefe cambia de tramo en la tabla de abajo, tanto al acercarse como al alejarse. Si una ventana lo tapa, tiembla al cerrarla.
- Al girar, toda la pantalla se desliza hacia la izquierda, se desenfoca y se funde a negro; el pasillo entra por la derecha siguiendo el mismo movimiento. Al volver ocurre lo contrario.
- Se ve el pasillo de la región, sin puertas y a oscuras, con el jefe al fondo. Se vuelve con «Volver la vista», pulsando en cualquier sitio o con Esc; la carta elegida se conserva.
- El jefe crece y se aclara con cada avance, según la parte del límite recorrida, igual en todas las dificultades. Si se le retrasa, se ve más lejos. Los ojos laten despacio. Los tramos y las frases son provisionales:

| Recorrido | Imagen | Frase |
| --- | --- | --- |
| 0–25 % | Dos puntos rojos | «Algo te mira desde el fondo.» |
| 25–50 % | Una silueta apenas visible | «Hay una forma detrás de esos ojos.» |
| 50–75 % | El cuerpo, en penumbra | «Ya puedes oír cómo arrastra las patas.» |
| Desde el 75 % | Llena el pasillo, nítido | «Está a unos pasos.» |
| A 10 metros o menos | La cabeza ocupa casi toda la vista | «Está justo detrás de ti.» |

- Desde el 75 %, el botón se tiñe de rojo y late, para que el jefe no llegue sin aviso.
- **Con el jefe delante**, la pantalla empieza a girar, los tentáculos entran por los bordes («Sus tentáculos te cierran el paso.») y la devuelven a su sitio.

### El jefe alcanza al grupo

La pantalla se funde a negro y el Coloso se abalanza desde la oscuridad y sus tentáculos entran por los bordes, con «El Coloso te ha alcanzado» y el motivo. El combate no sigue hasta pulsar «Hacerle frente»; entonces los tentáculos se retiran. Si ocurre en un combate, antes se ve el final de la ronda con los enemigos que había. En su sala no hay presentación.

## Vista de rutas

- La cabecera muestra la sala actual y, a su lado, la capa («Capa 2 de 5») o el piso al que bajan las Escaleras. El piso y la región se leen solo en la barra de pisos.
- La vista muestra solo las rutas disponibles desde la sala actual y siempre presenta su categoría (pasillo, celda, despensa, armería o escaleras). Un control muestra u oculta el contenido (combate, vacío, reclutamiento, entre otros).
- **La sala se ve en primera persona** y cada ruta es una puerta que se pulsa, con su nombre en un rótulo:
  - Con una salida, está al fondo del pasillo; con dos, una en cada pared; con tres, además la del fondo; con cuatro, dos en cada pared.
  - En Prisiones, las celdas tienen puerta de barrotes; la Despensa y la Armería, de madera. Las Escaleras tienen su propio dibujo, y cualquier otra salida usa el hueco de respaldo.
  - Las puertas están en penumbra y se iluminan al señalarlas o enfocarlas. Al elegir una, la vista avanza hacia ella y se oscurece.
  - En pantallas estrechas, las puertas se ven de frente y en fila.
- La party aparece debajo, con el mismo componente de tarjetas que en combate y los cuatro espacios de party, siempre en una sola fila ([combate.md](combate.md#disposición)).
- Un botón **Mapa** abre la vista general: se omiten las capas aún no visibles y la capa previa al jefe se sustituye por **...**, conectada con el jefe al extremo derecho; las salas visitadas muestran su tipo y nombre y las no elegidas aparecen como **???**.
- **Herramienta de desarrollo:** controles de testeo permiten revelar u ocultar los nombres en ambas vistas. No forman parte del juego.

## Ilustraciones

- Cada región puede tener un fondo de página, que también se ve en combate, y una escena: la sala vista de frente, donde están las puertas y, en combate, los enemigos. Una región sin arte usa la ilustración de respaldo, teñida con su color.
- Cada sección puede tener su ilustración, que sustituye al emoji en el modal de la sala.

## Salas sin combate

Al entrar en una sala sin combate, se abre un modal con la información de la sala. Se puede cerrar con una X o pulsando fuera del modal, pero no con Esc, que abre los [ajustes](ajustes.md); al cerrarlo, el mapa y la party permanecen visibles. El modal no repite el piso ni el nombre del evento, que ya cuenta la descripción, y solo ofrece «Volver al mapa» si la interacción no tiene su propia opción para marcharse. El desgaste de entrar en una sala se explica solo en el primer modal de la partida.

### Reclutamiento

- El encuentro tiene su propia ventana: el personaje de cuerpo entero, sobre la escena de la región, y la conversación a su lado. En móvil, su busto queda arriba. Mientras no tenga ilustración se muestra su emoji.
- El título es su nombre. Antes de hablar se lee su historia; al hablar, su línea de diálogo la sustituye. No se muestra la descripción de la sala, que contaría lo mismo.
- La respuesta que recluta indica las cartas que se entregan o, si no se puede elegir, el motivo.
- **Traicionar** se distingue en rojo de las demás opciones y va al final. Tras elegirla, el personaje queda a oscuras.
- Si ya no queda nadie a quien reclutar en la sala, se dice en lugar de su descripción.

### Círculo ritual

- Primero se elige quién paga, con su cordura antes y después, y luego el hechizo. Solo aparecen los integrantes que pueden pagar; si no hay ninguno, los hechizos se ven, pero no se pueden elegir.

### Tomo olvidado

- Se lee la habilidad y se elige quién la aprende, con su cordura antes y después. Si a nadie le queda cordura, solo se puede salir.

### Altar

- El altar tiene su propia ventana: la piedra a la izquierda y, a la derecha, las cartas del inventario y de los mazos de los integrantes vivos, con las mismas pilas que el [inventario](inventario.md). En móvil, la piedra queda arriba. Las cartas se desplazan en vertical; el altar y la salida quedan siempre a la vista.
- **Ofrecer cartas:** se arrastran hasta el altar, o se eligen y se pulsa el altar. Se pueden elegir varias a la vez, de cualquier dueño, hasta las que aún admite; al pasarse, la nueva sustituye a la primera elegida. Las copias de un equipo van juntas: al elegir o arrastrar una, el borde dorado las marca todas, y todas acompañan al cursor y arden.
- Cada carta muestra los metros que retrasa; en un equipo, los del conjunto («−60 metros las 3»). Antes de confirmar se lee el retraso total, ya descontados los 10 de usar el altar, que nunca supera lo que ha avanzado el jefe. No se muestra a qué distancia está.
- Las cartas ofrecidas aparecen sobre la piedra y se consumen de abajo arriba, como papel ardiendo. El sacrificio se aplica al momento: cerrar durante la animación no lo cambia.
- Tras la última carta que admite, la ventana se cierra sola.

## Mano de consumibles

- En exploración, la party aparece entre las rutas y la mano de consumibles.
- La mano muestra los consumibles de recuperación del inventario general antes de elegir la siguiente sala. Los ataques consumibles, como la Daga, no forman parte de esta mano.
- Se usa una carta seleccionándola y pulsando una tarjeta de integrante válida, o arrastrándola hasta ese integrante. Los objetivos válidos se resaltan. La carta se consume al aplicar su efecto.
