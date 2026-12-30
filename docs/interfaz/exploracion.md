# Interfaz de exploración

Las reglas de la mazmorra están en [../diseno/mazmorra.md](../diseno/mazmorra.md).

## Objetivo visual

- La presentación final de la exploración debe ser en **primera persona**: el jugador ve la sala como un espacio y elige entre puertas o pasillos visibles. El mapa de nodos es una herramienta provisional de navegación y no sustituye ese objetivo.
- Para el MVP, se recomienda representar el entorno con ilustraciones 2D por capas y transiciones CSS, en lugar de crear un entorno 3D completo.
- **Mirar atrás** está disponible durante la exploración y el combate. Activa una animación de giro de cabeza y muestra un pasillo oscuro con el jefe al fondo: al principio solo se ven sus ojos, y la imagen aumenta de tamaño y nitidez conforme se acerca ([../diseno/jefe.md](../diseno/jefe.md)).

## Vista de rutas

- La vista muestra en una fila horizontal solo las rutas disponibles desde la sala actual y siempre presenta su categoría e icono (pasillo, celda, despensa, armería o escaleras). Un control muestra u oculta el contenido (combate, vacío, reclutamiento, entre otros).
- Las tarjetas de ruta tienen ancho limitado. La party aparece debajo, con el mismo componente de tarjetas que en combate y los cuatro espacios de party.
- Un botón **Mapa** abre la vista general: se omiten las capas aún no visibles y la capa previa al jefe se sustituye por **...**, conectada con el jefe al extremo derecho; las salas visitadas muestran su tipo y nombre y las no elegidas aparecen como **???**.
- **Herramienta de desarrollo:** controles de testeo permiten revelar u ocultar los nombres en ambas vistas. No forman parte del juego.

## Salas sin combate

Al entrar en una sala sin combate, se abre un modal con la información de la sala. Se puede cerrar con una X, con Esc o pulsando fuera del modal; al cerrarlo, el mapa y la party permanecen visibles.

## Mano de consumibles

- En exploración, la party aparece entre las rutas y la mano de consumibles.
- La mano muestra los consumibles de recuperación del inventario general antes de elegir la siguiente sala. Los ataques consumibles, como la Daga, no forman parte de esta mano.
- Se usa una carta seleccionándola y pulsando una tarjeta de integrante válida, o arrastrándola hasta ese integrante. Los objetivos válidos se resaltan. La carta se consume al aplicar su efecto.
