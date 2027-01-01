# Estado del proyecto

Este es el único documento que recoge el avance. Al terminar una tarea, actualiza este archivo; los documentos de `diseno/`, `interfaz/` y `tecnico/` describen el juego tal como debe ser y no cambian por avanzar.

> **Estado del diseño:** borrador de MVP  
> **Resumen:** fases 1–4 implementadas; quedan la presentación final de exploración, el guardado local y los cambios de diseño de la lista de abajo. El backend queda condicionado a [tecnico/backend.md](tecnico/backend.md).

## Fases

1. **Modelo de datos y motor mínimo — completada.** Estructura React/TypeScript/Vite, modelo de partida, mazos, recursos, combate por partes, turnos y condiciones de victoria y derrota.
2. **Combate jugable — completada.** Zombi, guardia y los enemigos de cada región con sus mecánicas propias (curar, Grito de mando, invocar, Oculto y ataques que quitan cordura o hambre); intenciones enemigas, ataques, Ira, Soborno, sangrado, selección de objetivos, arrastrar y soltar, tiradas visibles (d20 y moneda sobre quien tira), tooltips y vistas de robo, descarte y consumibles usados.
3. **Exploración — completada.** Mapa reproducible de cinco pisos con la progresión de regiones (Prisiones, Cavernas o Espesura, Minas o Espesura, Laboratorio y El núcleo), cada uno con 4–6 capas de 1–4 salas; conexiones entre capas y pisos; máximo de 1/2/3 enemigos, requisito de reclutamiento de 1/2/3 puntos y comida escalada hasta el tercer piso; party persistente y desgaste de hambre y cordura cada dos salas. Vista horizontal de destinos y modal para las salas sin combate.
4. **Sistemas de partida — implementada.** Despensas escaladas por piso, botín ponderado asignable durante el combate, Daga, eventos de susurros y alijo, reclutamiento con consumibles del inventario o de cualquier integrante, inventario general, equipamiento con límites de mazo y copias, huida por cordura, carne por inanición, jefe perseguidor y selección de dificultad.
5. **Presentación — parcial.** El juego ya usa ilustraciones para los enemigos (por capas, una por parte del cuerpo, en combate, y de cuerpo entero en el bestiario), las regiones (fondo de página y escena), las puertas de la exploración en primera persona, las salas y los retratos de la party ([tecnico/arquitectura.md](tecnico/arquitectura.md#cómo-añadir-una-ilustración)). Por ahora solo hay arte del Guardia, del personaje inicial y de Prisiones (fondo, escena, dos puertas y escaleras); las demás regiones y salidas usan una ilustración de respaldo, y el resto sigue con emojis. Los colores por región son provisionales. Falta ese arte, las demás transiciones, «Mirar atrás», el acabado del inventario y la coreografía completa de las ilusiones de [interfaz/combate.md](interfaz/combate.md#ilusiones) (ahora los paneles solo aparecen desde el centro y se reparten).
6. **Guardado local y balance — parcial.** La puntuación se calcula y se muestra como operación en la pantalla final. El menú de ajustes del título (velocidad de animación, semilla y dificultad recordada) se guarda en el navegador, y el modo desarrollador ofrece el panel de depuración, los escenarios por URL y pruebas de componentes de los flujos principales ([tecnico/herramientas.md](tecnico/herramientas.md)). El título también ofrece el bestiario, con sus entradas desbloqueables y el contador de derrotas guardados en el navegador, y el simulador de combate ([interfaz/bestiario-simulador.md](interfaz/bestiario-simulador.md)). Falta registrarla con la ruta (y su animación por los nodos recorridos), el guardado local versionado y el ajuste de balance. Integrar servicio y cuentas solo cuando se inicie esa etapa ([tecnico/backend.md](tecnico/backend.md)).

El mapa y la partida actual solo viven en memoria; no hay guardado ni reanudación.

## Alcance confirmado para el MVP

- Un personaje jugable, el Ladrón: el primero de los cuatro personajes iniciales previstos.
- Un personaje reclutable que es una copia del inicial: tres cartas de espada corta y tres de bloqueo, sin consumibles. El sistema de personajes de [diseno/personajes.md](diseno/personajes.md) (fichas, conversación, requisitos, encuentros e intercambios) ya está implementado y este aliado es la única ficha del catálogo, con historia y diálogo provisionales; el resto del catálogo puede entrar después.
- El zombi, el guardia y los enemigos de cada región de [diseno/enemigos.md](diseno/enemigos.md).
- El jefe perseguidor, el Coloso, con los dos Pilares de contención de su sala ([diseno/jefe.md](diseno/jefe.md)).
- Las cuatro secciones de Prisiones (Pasillo, Celda, Despensa y Armería) con todos sus eventos.
- Todos los consumibles y piezas de equipamiento definidos, incluidas las Vendas, la Daga y la carne (cecina).
- Las tres dificultades: fácil, medio y difícil. Para el prototipo solo cambian el límite de rondas antes de que irrumpa el jefe.
- Un mapa de cinco pisos, uno por región de la progresión, con cuatro a seis capas por piso y una a cuatro salas por capa, además de la entrada y el jefe.
- Los eventos y probabilidades de [diseno/mazmorra.md](diseno/mazmorra.md).
- La interfaz de combate de [interfaz/combate.md](interfaz/combate.md).
- La interfaz simplificada de exploración en primera persona, inventario y «Mirar atrás», con CSS y animaciones propias.
- Solo en español.

## Valores provisionales para validar en pruebas

1. **Cólera:** daño base de 4 (8 con Ira) y 50% de probabilidad de fallar.
2. **Daga:** +10 a la tirada al apuntar a la cabeza, es decir, acierta con resultados de 10 a 20 (11/20).
3. **Bloqueo:** Escudo de 4 puntos de armadura y Bloqueo inicial de 2 cargas de ½.
4. **Jefe:** límites de 120, 60 y 40 rondas por partida, mantenidos con los cinco pisos; el Altar retrasa 3 rondas por carta (6 si es equipo, hasta 3 cartas) y la Traición, 10 rondas a cambio de 1 de cordura por integrante. El Coloso tiene 20/150/40, las acciones y pesos de [diseno/jefe.md](diseno/jefe.md#el-coloso) y Sobrecarga de 10; cada pilar, 25 de vida, y su Purga, 40 de daño.
5. **Pesos de sala y botín:** tablas de [diseno/mazmorra.md](diseno/mazmorra.md), incluidos los pesos de secciones y eventos de cada región.
6. **Vendas** ([diseno/efectos-de-estado.md](diseno/efectos-de-estado.md)): eliminan todas las acumulaciones de sangrado mientras se define si deben quitar solo algunas.
7. **Personajes reclutables** ([diseno/personajes.md](diseno/personajes.md)): +1 de peso por encuentro sin reclutar; el aliado genérico puede reclutarse varias veces por partida.
8. **Puntuación** ([diseno/puntuacion.md](diseno/puntuacion.md)): 1 punto por barra y por carta conservada, 10 por capa, 50 por victoria y ×1/×1,5/×2 por dificultad.
9. **Objetivos de balance:** una partida debería durar de 30 a 45 minutos, con tasas de victoria aproximadas del 60% en fácil, 30% en medio y 10% en difícil. Los demás valores se ajustan para acercarse a estos objetivos.

## Diferencias entre diseño y código

Cambios decididos que el código aún no refleja. Al implementar uno, quítalo de esta lista.

1. **Simulador de balance** ([tecnico/herramientas.md](tecnico/herramientas.md#herramientas-de-balance-previstas)): el bot de reglas sencillas, el resumen de métricas y los valores ajustables agrupados en `content/tuning.ts`.
2. **Telemetría local** ([tecnico/herramientas.md](tecnico/herramientas.md#herramientas-de-balance-previstas)): el resumen de cada partida real guardado en el navegador y su exportación en JSON.

## Errores conocidos

1. **La ventana del Altar no cabe en pantallas bajas:** con muchas cartas distintas, `.room-modal` puede medir más que la pantalla y no se puede desplazar, así que las últimas cartas y «Dejar el altar» quedan fuera. Agrupar las copias iguales lo hace menos frecuente, pero no lo resuelve. Se puede cerrar con la X o con Esc. Falta limitar su alto y permitir el desplazamiento.

## Decisiones pendientes

- **Personajes reclutables, efectos de estado y jefe:** los puntos marcados «Por definir» en [diseno/personajes.md](diseno/personajes.md), [diseno/efectos-de-estado.md](diseno/efectos-de-estado.md) y [diseno/jefe.md](diseno/jefe.md). En personajes falta también confirmar las interpretaciones de [decisiones/2026-12-30-personajes-reclutables.md](decisiones/2026-12-30-personajes-reclutables.md).
- **Ilusiones:** confirmar las interpretaciones de [decisiones/2026-12-30-ilusiones.md](decisiones/2026-12-30-ilusiones.md).
- **Regiones:** los puntos «Por definir» de [diseno/mazmorra.md](diseno/mazmorra.md#resto-de-regiones): el personaje de la Cavidad, las fichas del Cazador, el Caballero, el Doctor y el Héroe, y los pesos. Falta también confirmar las interpretaciones de [decisiones/2026-12-30-eventos.md](decisiones/2026-12-30-eventos.md) y [decisiones/2026-12-30-progresion-regiones.md](decisiones/2026-12-30-progresion-regiones.md).
- **Fuentes de los nuevos efectos de estado:** los enemigos de cada región aplican Confuso, Huesos rotos, Envenenado, Gangrena, Ceguera y Quemadura; Paralizado no lo aplica todavía ningún enemigo, evento ni carta. Falta también confirmar las interpretaciones de [decisiones/2026-12-30-efectos-de-estado.md](decisiones/2026-12-30-efectos-de-estado.md).
- **Enemigos por región:** los puntos «Por definir» de [diseno/enemigos.md](diseno/enemigos.md) (dos nombres, el Habitante de las Cuevas frente al Habitante reclutable, el nombre del combate «Bestias», los efectos permanentes y Paralizado) y las interpretaciones de [decisiones/2026-12-31-enemigos-por-region.md](decisiones/2026-12-31-enemigos-por-region.md).
- **Ilustraciones:** confirmar las interpretaciones de [decisiones/2027-01-01-ilustraciones.md](decisiones/2027-01-01-ilustraciones.md).
- **Backend:** las decisiones de [tecnico/backend.md](tecnico/backend.md#decisiones-pendientes).
- **Título del juego:** por definir.
