# Colección, bestiario y simulador de combate

La pantalla de título ofrece, junto a **Ajustes** ([ajustes.md](ajustes.md)), el botón **Colección**; el simulador se abre desde la colección. Ambos son modales sobre el título, como los ajustes: se cierran con la X, con Esc o al pulsar fuera, y el título no repite su animación de entrada al cerrarlos. Al pasar de un modal a otro, el fondo oscuro se mantiene y solo entra el nuevo panel. La colección y el simulador tienen el mismo alto fijo; si el contenido no cabe, se desplaza en vertical. Ninguno de los dos cambia las reglas ni las partidas.

## Colección

- Tiene dos pestañas: **Cartas**, la primera que se ve, y **Bestiario**. Se cambia de una a otra pulsándolas o, con el foco en ellas, con las flechas izquierda y derecha. Junto a las pestañas se indica cuánto se ha descubierto de la que está abierta.
- El botón **Simulador**, junto al título, abre el simulador de combate. Al volver, la colección sigue en la misma pestaña.

## Cartas

- Muestra todas las cartas del catálogo en una cuadrícula: armas, bloqueos y consumibles, en ese orden. Las cartas que se añadan al catálogo aparecen solas.
- Una carta se **descubre** la primera vez que el grupo la tiene en una expedición, en el inventario o en el mazo de cualquier integrante: incluye las cartas iniciales, las de los personajes reclutados y el botín repartido, aunque se gaste en ese mismo combate. No cuentan las cartas que solo se ofrecen o se dejan en la sala, ni las del simulador.
- Una carta descubierta se ve como en la partida, con su descripción completa. Una sin descubrir aparece tapada, con «?».
- En modo desarrollador se ven todas; el recuento sigue contando solo las descubiertas.
- Se guarda en el navegador y se conserva entre partidas.

## Bestiario

- Tiene una entrada por enemigo, salvo las estructuras, como los Pilares de contención, y los tentáculos del Coloso, que salen en la ficha de este. Los enemigos que se añadan al catálogo aparecen solos.
- Una entrada se descubre en dos pasos:
  - Al **encontrar** al enemigo en un combate de una expedición se ven su nombre y su ilustración, con la pista «Derrótalo para descubrir el resto»; la carta aún no gira. Cuentan también los invocados y el jefe cuando irrumpe, pero no verlo con «Mirar atrás».
  - Al **derrotarlo** por primera vez se ve el resto.
- El recuento de la pestaña incluye los encontrados (por ejemplo, «Descubiertos: 2/3»).
- **Lista:** a la izquierda, los nombres de los enemigos; los no descubiertos aparecen como «???». Al pulsar un nombre se muestra su carta a la derecha. Al abrir el bestiario se muestra el primero.
- **Carta:** al pulsarla (o con Intro o Espacio) gira en horizontal, siempre en sentido horario visto desde arriba (el borde derecho se acerca y el izquierdo se aleja), y alterna entre sus dos caras. Una esquina doblada abajo a la derecha indica que se puede girar; al pasar el ratón o enfocar la carta, la esquina se levanta un poco y, con ratón, la carta se inclina unos 6°, como si asomara la otra cara.
  - **Delante:** la categoría, el nombre, la ilustración del enemigo, que ocupa todo el espacio libre de la cara, con sus partes del cuerpo y la vida de cada una, alineadas con la cabeza, el torso y las piernas, y el **contador de derrotas** («Derrotado N veces»).
  - **Detrás:** la ficha, con lo que no está delante: las acciones con su probabilidad y su efecto, la acción de Ira y el botín con sus probabilidades. En el Coloso, en lugar de las acciones, sus tentáculos con su ataque, vida, recarga y regeneración.
  - La carta ocupa todo el alto disponible y no cambia de tamaño al elegir otro enemigo; si una cara no cabe, se desplaza en vertical dentro de la carta.
  - La cara visible se mantiene al elegir otro enemigo, para comparar fichas o ilustraciones.
- Un enemigo no descubierto muestra, en lugar de la carta, una silueta «???» con la pista «Encuéntralo en una expedición para descubrirlo», y no gira.
- La ilustración es la imagen de cuerpo entero del enemigo, sin capas. Mientras un enemigo no tenga arte, es un emoji provisional, como en las cartas.
- En modo desarrollador se ven todas las entradas, también las no descubiertas (con el contador a 0); el recuento sigue contando solo las descubiertas.
- Cuenta cada enemigo derrotado en un combate de partida, se gane o se pierda ese combate, incluido el jefe. No cuentan los enemigos que expulsa el jefe al irrumpir ni los del simulador.
- El contador se guarda en el navegador y se conserva entre partidas.

## Simulador de combate

Un combate de práctica con la pantalla de combate normal. **Volver a la colección** regresa a la colección.

- **Grupo:** de 1 a 4 integrantes, elegidos entre el personaje inicial y los personajes reclutables, cada uno con su mazo inicial. Se puede ajustar su vida (de 1 a 15), hambre y cordura (de 0 a 15) y quitar cartas o añadir las descubiertas en la colección (en modo desarrollador, todas), hasta el límite del mazo.
- **Enemigos:** hasta tres, elegidos entre los derrotados alguna vez (en modo desarrollador, todos). El Coloso lucha siempre en su sala, entre sus dos Pilares de contención, y ocupa los tres puestos.
- El combate ocupa toda la pantalla, encima del título. El jefe perseguidor no irrumpe, y el botín se descarta.
- Al terminar, «Volver al simulador» regresa a la preparación, que conserva el grupo y los enemigos e indica el resultado del último combate.
- No cuenta para la colección ni afecta a las partidas.
