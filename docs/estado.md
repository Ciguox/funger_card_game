# Estado del proyecto

Este es el único documento que recoge el avance. Al terminar una tarea, actualiza este archivo; los documentos de `diseno/`, `interfaz/` y `tecnico/` describen el juego tal como debe ser y no cambian por avanzar.

> **Estado del diseño:** borrador de MVP  
> **Resumen:** fases 1–4 implementadas; quedan la presentación final de exploración, la puntuación, el guardado local y los cambios de diseño de la lista de abajo. El backend queda condicionado a [tecnico/backend.md](tecnico/backend.md).

## Fases

1. **Modelo de datos y motor mínimo — completada.** Estructura React/TypeScript/Vite, modelo de partida, mazos, recursos, combate por partes, turnos y condiciones de victoria y derrota.
2. **Combate jugable — completada.** Zombi y guardia; intenciones enemigas, ataques, Ira, Soborno, sangrado, selección de objetivos, arrastrar y soltar, tooltips y vistas de robo, descarte y consumibles usados.
3. **Exploración — completada.** Mapa reproducible de cinco pisos con la progresión de regiones (Prisiones, Cavernas o Espesura, Minas o Espesura, Laboratorio y El núcleo), cada uno con 4–6 capas de 1–4 salas; conexiones entre capas y pisos; máximo de 1/2/3 enemigos, requisito de reclutamiento de 1/2/3 puntos y comida escalada hasta el tercer piso; party persistente y desgaste de hambre y cordura cada dos salas. Vista horizontal de destinos y modal para las salas sin combate.
4. **Sistemas de partida — implementada.** Despensas escaladas por piso, botín ponderado asignable durante el combate, Daga, eventos de susurros y alijo, reclutamiento con consumibles del inventario o de cualquier integrante, inventario general, equipamiento con límites de mazo y copias, huida por cordura, carne por inanición, jefe perseguidor y selección de dificultad.
5. **Presentación — parcial.** Los fondos por región son provisionales: solo cambia el color del degradado (el de Prisiones es el original). Falta la exploración en primera persona, las ilustraciones por capas, las transiciones, «Mirar atrás», el acabado del inventario y la coreografía completa de las ilusiones de [interfaz/combate.md](interfaz/combate.md#ilusiones) (ahora los paneles solo aparecen desde el centro y se reparten).
6. **Guardado local y balance — pendiente.** Puntuación, pantalla de resultado, guardado local versionado y ajuste de balance. Integrar servicio y cuentas solo cuando se inicie esa etapa ([tecnico/backend.md](tecnico/backend.md)).

El mapa y la partida actual solo viven en memoria; no hay guardado ni reanudación.

## Alcance confirmado para el MVP

- Un personaje jugable: el primero de los cuatro personajes iniciales previstos.
- Un personaje reclutable que es una copia del inicial: tres cartas de espada corta y tres de bloqueo, sin consumibles. El sistema de personajes de [diseno/personajes.md](diseno/personajes.md) (fichas, conversación, requisitos, encuentros e intercambios) ya está implementado y este aliado es la única ficha del catálogo, con historia y diálogo provisionales; el resto del catálogo puede entrar después.
- Los dos enemigos definidos: zombi y guardia, también como enemigos provisionales de las regiones que aún no tienen los suyos.
- El jefe perseguidor. Mientras no se defina su ficha propia ([diseno/jefe.md](diseno/jefe.md)), reutiliza al guardia con los puntos de vida de cada parte triplicados.
- Las cuatro secciones de Prisiones (Pasillo, Celda, Despensa y Armería) con todos sus eventos.
- Todos los consumibles y piezas de equipamiento definidos, incluidas las Vendas, la Daga y la carne (cecina).
- Las tres dificultades: fácil, medio y difícil. Para el prototipo solo cambian el límite de rondas antes de que irrumpa el jefe.
- Un mapa de cinco pisos, uno por región de la progresión, con cuatro a seis capas por piso y una a cuatro salas por capa, además de la entrada y el jefe.
- Los eventos y probabilidades de [diseno/mazmorra.md](diseno/mazmorra.md).
- La interfaz de combate de [interfaz/combate.md](interfaz/combate.md).
- La interfaz simplificada de exploración en primera persona, inventario y «Mirar atrás», con Tailwind CSS y animaciones CSS propias.
- Solo en español.

## Valores provisionales para validar en pruebas

1. **Cólera:** daño base de 4 (8 con Ira) y 50% de probabilidad de fallar.
2. **Daga:** +10 a la tirada al apuntar a la cabeza, es decir, acierta con resultados de 10 a 20 (11/20).
3. **Bloqueo:** Escudo de 4 puntos de armadura y Bloqueo inicial de 2 cargas de ½.
4. **Jefe:** límites de 120, 60 y 40 rondas por partida, mantenidos con los cinco pisos.
5. **Pesos de sala y botín:** tablas de [diseno/mazmorra.md](diseno/mazmorra.md), incluidos los pesos de secciones y eventos de cada región.
6. **Vendas** ([diseno/efectos-de-estado.md](diseno/efectos-de-estado.md)): eliminan todas las acumulaciones de sangrado mientras se define si deben quitar solo algunas.
7. **Personajes reclutables** ([diseno/personajes.md](diseno/personajes.md)): +1 de peso por encuentro sin reclutar; el aliado genérico puede reclutarse varias veces por partida.
8. **Objetivos de balance:** una partida debería durar de 30 a 45 minutos, con tasas de victoria aproximadas del 60% en fácil, 30% en medio y 10% en difícil. Los demás valores se ajustan para acercarse a estos objetivos.

## Diferencias entre diseño y código

Cambios decididos que el código aún no refleja. Al implementar uno, quítalo de esta lista.

1. **Jefe perseguidor** ([diseno/jefe.md](diseno/jefe.md)): el contador por partida, la victoria al derrotar al jefe, los límites de 120/60/40 y la definición única del jefe en el avance de partida ya están implementados. El jefe ya tiene ficha propia (`pursuer_boss` en `src/game/content/enemies.ts`), pero con valores provisionales: las partes 15/120/30, las acciones del guardia y ningún botín. Faltan sus partes y acciones definitivas y los altares de su sala; ambos dependen de los puntos «Por definir» de ese documento.
2. **Puntuación** ([diseno/puntuacion.md](diseno/puntuacion.md)): no está implementada.
3. **Retrasar al jefe** ([diseno/jefe.md](diseno/jefe.md)): el evento de Sacrificio de cartas y la Traición a un personaje reclutable no están implementados; dependen de sus puntos «Por definir».

## Decisiones pendientes

- **Personajes reclutables, efectos de estado y jefe:** los puntos marcados «Por definir» en [diseno/personajes.md](diseno/personajes.md), [diseno/efectos-de-estado.md](diseno/efectos-de-estado.md) y [diseno/jefe.md](diseno/jefe.md). En personajes falta también confirmar las interpretaciones de [decisiones/2026-12-30-personajes-reclutables.md](decisiones/2026-12-30-personajes-reclutables.md).
- **Ilusiones:** confirmar las interpretaciones de [decisiones/2026-12-30-ilusiones.md](decisiones/2026-12-30-ilusiones.md).
- **Regiones:** los puntos «Por definir» de [diseno/mazmorra.md](diseno/mazmorra.md#resto-de-regiones): los enemigos propios de cada región (ahora, zombis y guardias), el personaje de la Cavidad, las fichas del Cazador, el Caballero, el Doctor y el Héroe, y los pesos. Falta también confirmar las interpretaciones de [decisiones/2026-12-30-eventos.md](decisiones/2026-12-30-eventos.md) y [decisiones/2026-12-30-progresion-regiones.md](decisiones/2026-12-30-progresion-regiones.md).
- **Fuentes de los nuevos efectos de estado:** Confuso, Huesos rotos, Envenenado, Gangrena, Ceguera, Quemadura y Paralizado ya funcionan en el motor y se muestran en la interfaz, pero ningún enemigo, evento ni carta los aplica todavía. Falta también confirmar las interpretaciones de [decisiones/2026-12-30-efectos-de-estado.md](decisiones/2026-12-30-efectos-de-estado.md).
- **Backend:** las decisiones de [tecnico/backend.md](tecnico/backend.md#decisiones-pendientes).
- **Título del juego:** por definir.
