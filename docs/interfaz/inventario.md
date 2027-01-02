# Interfaz de inventario

Las reglas de inventario y equipamiento están en [../diseno/cartas-y-equipo.md](../diseno/cartas-y-equipo.md#inventario-y-equipamiento).

- El inventario se presenta en una zona general fijada arriba y hasta cuatro filas desplazables, una por personaje. Si falta un personaje, su fila vacía se conserva como plantilla con borde discontinuo.
- Cada fila de personaje muestra su retrato en la primera columna y sus barras en la última: vida, hambre y cordura.
- Los mazos se muestran con el mismo diseño de carta que en combate, sin el dueño, que ya indica la fila. La ayuda aparece una sola vez, en el pie.
- Cada fila empieza con los dos huecos de accesorio, separados del mazo. Los libres son casillas con borde discontinuo. Un accesorio se mueve igual que una carta.
- Las copias iguales se agrupan en pilas ladeadas: la carta superior selecciona el grupo. En los consumibles, las cartas visibles detrás se pueden apagar para excluirlas del movimiento; el equipo se mueve entero.
- Las copias desactivadas se ven apagadas, al final de la pila. Los botones **−** y **+** para cambiarlas a mano están ocultos (`TUNING.deck.toggleCopies`).
- Al elegir en el inventario una carta permanente, el pie avisa de que quien la reciba ya no podrá quitársela.
- El grupo activo se arrastra a otra fila, o se selecciona con clic y se pulsa la fila de destino. Al pasar una carta al inventario, se elimina del mazo del personaje y deja de aparecer en combate.
- El contador del mazo solo incluye las copias activas.
- El [Altar](exploracion.md#altar) reutiliza estas pilas.
- El menú se cierra con una **X** en la esquina superior derecha o pulsando **Esc**.
