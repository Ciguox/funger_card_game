# Ajustes

Los ajustes se abren con **Esc** en cualquier pantalla, también en combate o con un evento abierto. En el título están además en el botón **Ajustes** y, durante la partida, en el botón **⚙** de la esquina superior derecha, necesario en pantallas táctiles. Son un modal que se cierra con la X, con Esc o al pulsar fuera de él. Los ajustes se guardan en el navegador y se conservan entre partidas.

| Ajuste | Opciones | Efecto |
| --- | --- | --- |
| Velocidad de animación | Normal, Rápida, Sin animaciones | Rápida reproduce las animaciones al doble de velocidad; Sin animaciones las salta y muestra directamente el estado final. Los temporizadores ligados a una animación (salida de los muertos, reinicio del descenso) se ajustan igual. |
| Semilla de la partida (solo en el título) | Un número, o vacía | La misma semilla genera la misma mazmorra. Vacía, cada partida usa una semilla nueva. No se guarda: solo afecta a la partida que se empieza. |
| Guardar y salir (solo durante la partida) | Botón | Vuelve al título con la partida guardada. En combate avisa de que este empezará de nuevo al continuar. |
| Abandonar (solo durante la partida) | Botón con confirmación | Da al grupo por derrotado y muestra la puntuación ([../diseno/supervivencia.md](../diseno/supervivencia.md#derrota-y-final-de-partida)). |
| Modo desarrollador | Interruptor (activado o no) | Muestra las herramientas de depuración en la partida ([../tecnico/herramientas.md](../tecnico/herramientas.md)). |

- Si hay abierta una ventana de consulta (inventario, mapa o una pila de cartas), o un modal del título, Esc la cierra; los ajustes se abren al pulsarlo otra vez. Los modales de evento no se cierran con Esc.
- **Borrar todo el progreso** (solo en el título) vacía la colección (cartas y bestiario) y el [historial](historial.md) y elimina la partida guardada, con confirmación y sin vuelta atrás. Conserva los ajustes, incluida la dificultad recordada. Todo progreso que se añada en el futuro debe borrarse también aquí.
- La dificultad elegida en el título se recuerda para la próxima vez.
- La semilla de la partida se muestra en la pantalla final, junto a las demás estadísticas.
- El tiempo que los avisos de las acciones enemigas permanecen en pantalla no depende de la velocidad de animación: es tiempo de lectura.

## Partida guardada

- La partida se guarda sola en el navegador después de cada cambio: al entrar en una sala, resolver un evento, mover cartas o usar consumibles. Solo hay una.
- Si se cierra el juego en mitad de un combate, al continuar el combate **empieza de nuevo con la misma semilla**: los mismos enemigos y el grupo tal como entró. Si se cierra con un evento abierto, sigue abierto.
- El título ofrece **Continuar**, con el piso y la dificultad. Empezar otra expedición pide confirmación, porque sustituye a la guardada.
- Al ganar, perder o abandonar, la partida guardada se borra.
- Si la partida guardada es de una versión del juego incompatible, el título avisa de que no se puede continuar.
