# Interfaz de exploración

Las reglas de la mazmorra están en [../diseno/mazmorra.md](../diseno/mazmorra.md).

## Objetivo visual

- La presentación final de la exploración debe ser en **primera persona**: el jugador ve la sala como un espacio y elige entre puertas o pasillos visibles. El mapa de nodos es una herramienta provisional de navegación y no sustituye ese objetivo.
- Para el MVP, se recomienda representar el entorno con ilustraciones 2D por capas y transiciones CSS, en lugar de crear un entorno 3D completo.
- **Mirar atrás** está disponible durante la exploración y el combate. Activa una animación de giro de cabeza y muestra un pasillo oscuro con el jefe al fondo: al principio solo se ven sus ojos, y la imagen aumenta de tamaño y nitidez conforme se acerca ([../diseno/jefe.md](../diseno/jefe.md)).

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

Al entrar en una sala sin combate, se abre un modal con la información de la sala. Se puede cerrar con una X, con Esc o pulsando fuera del modal; al cerrarlo, el mapa y la party permanecen visibles. El modal no repite el piso ni el nombre del evento, que ya cuenta la descripción, y solo ofrece «Volver al mapa» si la interacción no tiene su propia opción para marcharse.

En el Altar, las copias iguales de un mismo dueño se agrupan en una sola opción con su cantidad; cada pulsación deja una.

## Mano de consumibles

- En exploración, la party aparece entre las rutas y la mano de consumibles.
- La mano muestra los consumibles de recuperación del inventario general antes de elegir la siguiente sala. Los ataques consumibles, como la Daga, no forman parte de esta mano.
- Se usa una carta seleccionándola y pulsando una tarjeta de integrante válida, o arrastrándola hasta ese integrante. Los objetivos válidos se resaltan. La carta se consume al aplicar su efecto.
