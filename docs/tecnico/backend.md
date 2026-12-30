# Prerrequisitos de backend

La versión final del juego contará con sistema de usuarios, tabla de clasificación (*leaderboard*) y rankings. El backend solo se justifica cuando aparece una necesidad que el navegador no puede cubrir: clasificaciones fiables, cuentas o partidas compartidas entre dispositivos. Mientras el juego sea de un jugador y local, un servidor añade latencia, coste y mantenimiento sin aportar valor. Este documento recoge qué debe estar resuelto antes de iniciar esa etapa.

## Qué no bloquea el backend

La presentación en primera persona, «Mirar atrás», Tailwind CSS y los personajes iniciales restantes son trabajo de interfaz y contenido; pueden avanzar en paralelo. Las reglas que cambian el resultado del combate, como las ilusiones o los efectos de estado, deben estar implementadas antes de verificar partidas en el servidor.

## Requisitos técnicos

1. **Puntuación implementada.** Las reglas de [../diseno/puntuacion.md](../diseno/puntuacion.md) deben calcularse en el motor, no en la interfaz, y mostrarse en la pantalla de resultado (`features/run-result`). Un ranking necesita una puntuación con reglas cerradas.
2. **Guardado local versionado.** Estado de partida y resultados serializables, con número de versión y migraciones, detrás de la interfaz de persistencia descrita en [arquitectura.md](arquitectura.md#estado-y-guardado). Ese formato es el que viajará después por la API.
3. **Partidas reproducibles.** El motor debe registrar la semilla y la lista ordenada de comandos del jugador, de modo que repetirlos produzca exactamente el mismo estado final. Los eventos previstos en [arquitectura.md](arquitectura.md#flujo-de-una-acción-de-combate) (`CardPlayed`, `DamageApplied`, `EnemyDefeated`…) sirven a la vez para animar y para auditar.
4. **Resultado de combate calculado por el motor.** Hoy la pantalla de combate entrega al avance de partida la party, la semilla y si se derrotó al jefe. Con un servidor, ese traspaso debe sustituirse por el estado que produce el propio motor; de lo contrario, el cliente podría declarar cualquier resultado.
5. **Semilla asignable desde fuera.** La partida debe poder iniciarse con una semilla recibida, no solo generada con el reloj del cliente, para permitir partidas verificables o diarias.
6. **Versión de contenido.** Cada partida guardada o enviada indica con qué versión del catálogo (cartas, enemigos, pesos y balance) se jugó, para que los ajustes de balance no invaliden partidas anteriores.

El motor ya cumple la base necesaria: es puro, todo el azar pasa por una semilla, la interfaz no calcula reglas y la ruta recorrida se conserva.

## Decisiones pendientes

| Decisión | Propuesta inicial |
| --- | --- |
| Usuarios | Proveedor de identidad externo; se puede jugar como invitado y vincular la cuenta después. |
| Qué se clasifica | Puntuación de [../diseno/puntuacion.md](../diseno/puntuacion.md), con un ranking por dificultad; profundidad alcanzada como criterio de desempate. |
| Partidas en la nube | Solo resultados en la primera versión; reanudar en otro dispositivo queda para más adelante. |
| Anti-trampas | El servidor repite la partida a partir de semilla y comandos antes de aceptarla en el ranking. |
| Semillas | El servidor asigna la semilla de las partidas clasificatorias; partida diaria con semilla común como opción posterior. |

Estas propuestas deben confirmarse antes de redactar el contrato de la API.

## Primer servicio

Cumplidos los requisitos anteriores, se propone un único servicio de partidas que asigne semillas, reciba resultados con su registro de comandos, los verifique con el mismo motor compartido entre cliente y servidor y publique las clasificaciones. El contrato se define primero en OpenAPI. Solo se separarán más servicios (cuentas, contenido, analítica) cuando uno de ellos tenga un ritmo de cambio, una carga o unos datos claramente propios.

## Orden recomendado

1. Puntuación, pantalla de resultado y guardado local versionado.
2. Registro de comandos, resultado de combate calculado por el motor, semilla externa y versión de contenido.
3. Confirmación de las decisiones pendientes de este documento.
4. Contrato OpenAPI e implementación del servicio de partidas.
