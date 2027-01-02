# Documentación del juego

Documentación de diseño y técnica de un roguelite deckbuilder para navegador. Sustituye al antiguo `DOCUMENTO_DISENO.md`.

## Qué leer según la tarea

| Tarea | Documentos |
| --- | --- |
| Entender el juego | [diseno/vision.md](diseno/vision.md) |
| Vida, hambre, cordura, muerte y final de partida | [diseno/supervivencia.md](diseno/supervivencia.md) |
| Aliados y reclutamiento | [diseno/personajes.md](diseno/personajes.md), [diseno/mazmorra.md](diseno/mazmorra.md) |
| Reglas de combate y enemigos | [diseno/combate.md](diseno/combate.md), [diseno/enemigos.md](diseno/enemigos.md), [diseno/efectos-de-estado.md](diseno/efectos-de-estado.md) |
| Cartas, mazos, equipo, consumibles e inventario | [diseno/cartas-y-equipo.md](diseno/cartas-y-equipo.md) |
| Hechizos y compañeros invocados | [diseno/hechizos.md](diseno/hechizos.md) |
| Habilidades | [diseno/habilidades.md](diseno/habilidades.md) |
| Mapa, salas, eventos y botín | [diseno/mazmorra.md](diseno/mazmorra.md) |
| Jefe perseguidor | [diseno/jefe.md](diseno/jefe.md) |
| Puntuación | [diseno/puntuacion.md](diseno/puntuacion.md) |
| Pantallas y presentación | [interfaz/combate.md](interfaz/combate.md), [interfaz/exploracion.md](interfaz/exploracion.md), [interfaz/inventario.md](interfaz/inventario.md), [interfaz/ajustes.md](interfaz/ajustes.md), [interfaz/historial.md](interfaz/historial.md), [interfaz/bestiario-simulador.md](interfaz/bestiario-simulador.md) |
| Estructura del código, motor, estado y guardado | [tecnico/arquitectura.md](tecnico/arquitectura.md) |
| Modo desarrollador, escenarios, pruebas de componentes y balance | [tecnico/herramientas.md](tecnico/herramientas.md) |
| Usuarios, rankings y servidor | [tecnico/backend.md](tecnico/backend.md) |
| Qué está hecho, qué falta y qué está pendiente de decidir | [estado.md](estado.md) |
| Por qué se tomó una decisión | [decisiones/](decisiones/) |

## Reglas de esta documentación

- **`diseno/` describe el juego tal como debe ser.** Es la fuente de verdad de las reglas. Si el código difiere, la diferencia debe figurar en [estado.md](estado.md); si no figura, es un error que hay que señalar.
- **`interfaz/` describe cómo se presenta.** No define reglas: si una pantalla necesita una regla, la toma de `diseno/`.
- **`estado.md` es el único documento que recoge el avance.** Los demás no dicen qué está implementado, para que cerrar una tarea solo obligue a tocar ese archivo.
- **«Por definir»** marca una regla abierta. No se convierte en decisión sin confirmarla; mientras tanto se conserva el comportamiento existente.
- **«Provisional»** marca un valor decidido que se ajustará en pruebas.
- Una regla se describe en un solo sitio; los demás documentos enlazan a ella.

## Glosario

| Término | Significado |
| --- | --- |
| Party | Grupo de hasta cuatro personajes que controla el jugador. |
| Integrante | Cada personaje de la party. |
| Compañero | Integrante creado por un hechizo: el Gólem de sangre o el Zombi. |
| Piso | Cada uno de los tres niveles de la mazmorra. |
| Capa | Fila de una a cuatro salas dentro de un piso; se avanza de capa en capa. |
| Sala | Nodo del mapa: combate, evento, despensa, celda, armería o Escaleras. |
| Escaleras | Sala de transición entre dos pisos. |
| Fase | Mitad de una ronda de combate: fase del jugador o fase enemiga. |
| Ronda | Una fase del jugador seguida de una fase enemiga. |
| Mano común | Cartas robadas por todos los integrantes en una fase del jugador. |
| Acumulación | Unidad de intensidad de un efecto de estado acumulable. |
| Armadura | Puntos que absorben daño golpe a golpe (reducción directa). |
| Carga de bloqueo | Uso de una reducción porcentual; cada golpe gasta una. |
| Semilla | Número que hace reproducibles el mapa y el azar de una partida. |
