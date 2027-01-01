# Interfaz de inventario

Las reglas de inventario y equipamiento están en [../diseno/cartas-y-equipo.md](../diseno/cartas-y-equipo.md#inventario-y-equipamiento).

- El inventario se presenta en una zona general fijada arriba y hasta cuatro filas desplazables, una por personaje. Si falta un personaje, su fila vacía se conserva como plantilla con borde discontinuo.
- Cada fila de personaje muestra su retrato en la primera columna y sus barras en la última: vida, hambre y cordura.
- Los mazos se muestran con el mismo diseño de carta que en combate, sin el dueño, que ya indica la fila. La ayuda aparece una sola vez, en el pie.
- Las copias iguales se agrupan en pilas ladeadas: la carta superior selecciona el grupo y las cartas visibles detrás se pueden apagar para excluirlas del movimiento.
- El grupo activo se arrastra a otra fila, o se selecciona con clic y se pulsa la fila de destino. Al pasar una copia equipada al inventario, se elimina del mazo del personaje y deja de aparecer en combate.
- Las copias de una pieza de equipo pueden mostrarse ligeramente apiladas. Al retirar una copia se actualiza el contador del mazo; al retirar la última, el equipo vuelve al inventario general.
- El [Altar](exploracion.md#altar) reutiliza estas pilas.
- El menú se cierra con una **X** en la esquina superior derecha o pulsando **Esc**.
