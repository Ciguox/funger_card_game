# Estado del proyecto

Este es el único documento que recoge el avance. Al terminar una tarea, actualiza este archivo; los documentos de `diseno/`, `interfaz/` y `tecnico/` describen el juego tal como debe ser y no cambian por avanzar.

> **Estado del diseño:** borrador de MVP  
> **Resumen:** fases 1–4 implementadas; quedan la presentación final de exploración, el balance y los cambios de diseño de la lista de abajo. El backend queda condicionado a [tecnico/backend.md](tecnico/backend.md).

## Fases

1. **Modelo de datos y motor mínimo — completada.** Estructura React/TypeScript/Vite, modelo de partida, mazos, recursos, combate por partes, turnos y condiciones de victoria y derrota.
2. **Combate jugable — completada.** Zombi, guardia y los enemigos de cada región con sus mecánicas propias (curar, Grito de mando, invocar, Oculto y ataques que quitan cordura o hambre); intenciones enemigas, ataques, Ira, Soborno, sangrado, selección de objetivos, arrastrar y soltar, tiradas visibles (d20 y moneda sobre quien tira), tooltips y vistas de robo, descarte y consumibles usados.
3. **Exploración — completada.** Mapa reproducible de cinco pisos con la progresión de regiones (Prisiones, Cavernas o Espesura, Minas o Espesura, Laboratorio y El núcleo), cada uno con 4–6 capas de 1–4 salas; conexiones entre capas y pisos; máximo de 1/2/3 enemigos, requisito de reclutamiento de 1/2/3 puntos y comida escalada hasta el tercer piso; party persistente y desgaste de hambre o cordura en cada sala. Vista horizontal de destinos y modal para las salas sin combate.
4. **Sistemas de partida — implementada.** Despensas escaladas por piso, botín ponderado asignable durante el combate, Daga, eventos de susurros y alijo, reclutamiento con consumibles del inventario o de cualquier integrante, inventario general, equipamiento con límites de mazo y copias, huida por cordura, carne por inanición, jefe perseguidor y selección de dificultad.
5. **Presentación — parcial.** El juego ya usa ilustraciones para los enemigos (por capas, una por parte del cuerpo, en combate, y de cuerpo entero en el bestiario), las regiones (fondo de página y escena), las puertas de la exploración en primera persona, las salas y los retratos de la party ([tecnico/arquitectura.md](tecnico/arquitectura.md#cómo-añadir-una-ilustración)). Por ahora solo hay arte del Zombi, del Guardia, del Coloso (cuerpo, cuatro tentáculos y su figura lejana de «Mirar atrás»), de los Pilares de contención (de momento, una copia de la del Altar), del personaje inicial, del Cazador, el Caballero, el Doctor y el Héroe, del Altar y de Prisiones (fondo, escena, dos puertas y escaleras); las demás regiones y salidas usan una ilustración de respaldo, y el resto sigue con emojis. Los colores por región son provisionales. Falta ese arte, las demás transiciones, el acabado del inventario y la coreografía completa de las ilusiones de [interfaz/combate.md](interfaz/combate.md#ilusiones) (ahora los paneles solo aparecen desde el centro y se reparten).
6. **Guardado local y balance — parcial.** La puntuación se calcula y se muestra como operación en la pantalla final. La partida en curso se guarda sola y se puede continuar desde el título ([interfaz/ajustes.md](interfaz/ajustes.md#partida-guardada)). Los ajustes, disponibles también durante la partida con Esc, se guardan en el navegador, y el modo desarrollador ofrece el panel de depuración, los escenarios por URL y pruebas de componentes de los flujos principales ([tecnico/herramientas.md](tecnico/herramientas.md)). El título también ofrece la colección, con las cartas obtenidas y el bestiario (entradas desbloqueables y contador de derrotas), guardados en el navegador, y el simulador de combate ([interfaz/bestiario-simulador.md](interfaz/bestiario-simulador.md)). Cada partida terminada queda en el historial, con su ruta, y se puede exportar ([interfaz/historial.md](interfaz/historial.md)). Un bot mide el balance por dificultad ([tecnico/herramientas.md](tecnico/herramientas.md#simulador-de-balance)); falta ajustar los valores. Integrar servicio y cuentas solo cuando se inicie esa etapa ([tecnico/backend.md](tecnico/backend.md)).

## Alcance confirmado para el MVP

- Un personaje jugable, el Ladrón: el primero de los cuatro personajes iniciales previstos.
- Un personaje reclutable que es una copia del inicial: tres cartas de espada corta y tres de bloqueo, sin consumibles. El sistema de personajes de [diseno/personajes.md](diseno/personajes.md) (fichas, conversación, requisitos, encuentros e intercambios) ya está implementado y este aliado es la única ficha del catálogo, con historia y diálogo provisionales; el resto del catálogo puede entrar después.
- El zombi, el guardia y los enemigos de cada región de [diseno/enemigos.md](diseno/enemigos.md).
- El jefe perseguidor, el Coloso, con los dos Pilares de contención de su sala ([diseno/jefe.md](diseno/jefe.md)).
- Las cuatro secciones de Prisiones (Pasillo, Celda, Despensa y Armería) con todos sus eventos.
- Todos los consumibles y piezas de equipamiento definidos, incluidas las Vendas, la Daga, la carne (cecina) y las 18 armas de cofres y eventos.
- Los once primeros hechizos y sus dos compañeros ([diseno/hechizos.md](diseno/hechizos.md)).
- Las diez primeras habilidades y el Tomo olvidado ([diseno/habilidades.md](diseno/habilidades.md)).
- Las tres dificultades: fácil, medio y difícil. Cambian la distancia a la que empieza el jefe y la vida de los enemigos.
- Un mapa de cinco pisos, uno por región de la progresión, con cuatro a seis capas por piso y una a cuatro salas por capa, además de la entrada y el jefe.
- Los eventos y probabilidades de [diseno/mazmorra.md](diseno/mazmorra.md).
- La interfaz de combate de [interfaz/combate.md](interfaz/combate.md).
- La interfaz simplificada de exploración en primera persona, inventario y «Mirar atrás», con CSS y animaciones propias.
- Solo en español.

## Valores provisionales para validar en pruebas

1. **Cólera:** daño base de 4 (8 con Ira) y 50% de probabilidad de fallar.
2. **Familias de armas** ([diseno/cartas-y-equipo.md](diseno/cartas-y-equipo.md#familias)): el reparto de armas, el sangrado de cada espada, la probabilidad de cada maza y el +5 a la cabeza de las de precisión (6/20), que la Daga comparte.
3. **Bloqueo:** los valores y las copias de las [protecciones](diseno/cartas-y-equipo.md#protecciones), sus pesos de botín y el Bloqueo inicial de 2 cargas del 25%.
   Incluye los [accesorios](diseno/cartas-y-equipo.md#accesorios-y-almas): sus efectos y su reparto en los cofres.
4. **Jefe:** límites de 600, 500 y 400 metros por partida; el Altar retrasa 30 metros por consumible y 60 por equipo con todas sus copias (hasta 3 ofrendas) y la Traición, 100 metros a cambio de 1 de cordura por integrante. El Coloso tiene 150 de vida en el cuerpo y 12 en cada tentáculo, con los ataques, recargas de 1 o 2 turnos y regeneración de 2 de [diseno/jefe.md](diseno/jefe.md#el-coloso); cada pilar, 25 de vida, y su Purga, 40 de daño.
5. **Pesos de sala y botín:** tablas de [diseno/mazmorra.md](diseno/mazmorra.md), incluidos los pesos de secciones y eventos de cada región.
6. **Vendas** ([diseno/efectos-de-estado.md](diseno/efectos-de-estado.md)): eliminan todas las acumulaciones de sangrado mientras se define si deben quitar solo algunas.
7. **Personajes reclutables** ([diseno/personajes.md](diseno/personajes.md)): +1 de peso por encuentro sin reclutar; el aliado genérico puede reclutarse varias veces por partida.
8. **Puntuación** ([diseno/puntuacion.md](diseno/puntuacion.md)): 1 punto por barra, por consumible y por juego de copias de equipo conservado, 10 por capa, 50 por victoria y ×1/×1,5/×2 por dificultad.
9. **Mirar atrás** ([interfaz/exploracion.md](interfaz/exploracion.md#mirar-atrás)): los tramos, las frases y el aviso desde el 75 % del recorrido.
10. **Armas** ([diseno/cartas-y-equipo.md](diseno/cartas-y-equipo.md#armas)): todos sus valores, los estados en enemigos y los pesos del Cofre, Pecado Azul y Miasma. El equipo llega con todas sus copias.
11. **Hechizos y compañeros** ([diseno/hechizos.md](diseno/hechizos.md)): daños, costes, copias, la vida del Zombi y el coste (3 de cordura) y los pesos de los círculos rituales.
12. **Objetivos de balance:** una partida debería durar de 30 a 45 minutos, con tasas de victoria aproximadas del 60% en fácil, 30% en medio y 10% en difícil. Los demás valores se ajustan para acercarse a estos objetivos.

### Mediciones de balance

Con el [simulador de balance](tecnico/herramientas.md#simulador-de-balance), a 2027-01-01. Las tasas son las del bot. Los pasos son los del simulador: uno equivale a 10 metros.

| Versión | Fácil | Medio | Difícil |
| --- | ---: | ---: | ---: |
| v1: desgaste cada dos salas, límites de 120/60/40 rondas, misma vida enemiga | 22% | 22% | 22% |
| v2: desgaste en cada sala, pasos por sala y opción, límites de 60/50/40, vida ×0,8/×1/×1,2 | 2,7% | 1,6% | 2,3% |
| v3: barras de 15 y desgaste de hambre **o** cordura al azar en cada sala; lo demás, como v2 | 58% | 49% | 42% |
| v4: el Coloso con cuerpo y tentáculos | 47% | 24% | 10% |
| v5: el jefe ataca en cualquier sala al alcanzar al grupo | 46% | 21% | 9% |
| v6: 18 armas, cofres y equipo con todas sus copias | sin medir | sin medir | sin medir |
| v8: familias de armas, estados por parte, Gangrena por ronda y Lanza Sergal a 12 | sin medir | sin medir | sin medir |
| v9: hechizos, compañeros y círculos rituales; el bot no usa ninguno | sin medir | sin medir | sin medir |
| v10: Feromonas y hechizos curativos | sin medir | sin medir | sin medir |
| v11: enjambre, cuervos y plaga; Ceguera en los enemigos | sin medir | sin medir | sin medir |
| v12: habilidades y Tomo olvidado; el bot no los usa | sin medir | sin medir | sin medir |
| v13: Bloqueo inicial al 25% y hallazgos sin elección, salvo en los círculos | sin medir | sin medir | sin medir |
| v14: Postura defensiva una vez por ronda y objetivo, sin tope de porcentaje | sin medir | sin medir | sin medir |
| v15: Devorar, Grito de guerra y Puntería | sin medir | sin medir | sin medir |
| v16: Devorar como ataque y Puntería +7 con cualquier arma | sin medir | sin medir | sin medir |
| v17 (actual): Robar, En guardia y Sprintar | sin medir | sin medir | sin medir |
| Objetivo | 60% | 30% | 10% |

- **Duración (v3, sin límite del jefe):** llegar a su sala cuesta de media 52–54 pasos: unas 29 salas, 8–10 rondas de combate y el resto, opciones. La partida media termina en el paso 45–47.
- **El Coloso con tentáculos (v4, 5.000 partidas por dificultad):** en su sala el grupo gana el 76% / 55% / 44% de los combates (antes, alrededor del 90%). Medio y difícil quedan cerca del objetivo; fácil, por debajo.
- **Encontrarse pronto con el jefe no es un atajo (v5, 5.000 partidas por dificultad):** cuando alcanza al grupo, sin pilares, este gana el 11% / 18% / 12% (v4: 1% / 10% / 6%). Actuar antes que él ayuda, pero sigue siendo casi invencible.
- **El jefe alcanza a más grupos (v5):** en el 5%, 32% y 55% de las partidas (v4: 3%, 20% y 46%), porque ya no se le esquiva evitando combates. El Altar se usa en el 5%, 24% y 26%.
- **Ajustes probados sobre v3** (medio / difícil): vida enemiga ×1,3 y ×1,7, 32% / 22%; ×1,2 y ×1,6 con el Coloso ×1,5 además, 30% / 17%; ×1,5 y ×2,1, 21% / 13%.
- **Los pilares ya compensan (v4):** el cuerpo solo cuesta 150 de daño; con los dos pilares, 120, y cada uno corta además los cuatro tentáculos.

## Diferencias entre diseño y código

Cambios decididos que el código aún no refleja. Al implementar uno, quítalo de esta lista.

Ninguna por ahora.

## Decisiones pendientes

- **Personajes reclutables, efectos de estado y jefe:** los puntos marcados «Por definir» en [diseno/personajes.md](diseno/personajes.md), [diseno/efectos-de-estado.md](diseno/efectos-de-estado.md) y [diseno/jefe.md](diseno/jefe.md). En personajes falta también confirmar las interpretaciones de [decisiones/2026-12-30-personajes-reclutables.md](decisiones/2026-12-30-personajes-reclutables.md).
- **Ilusiones:** confirmar las interpretaciones de [decisiones/2026-12-30-ilusiones.md](decisiones/2026-12-30-ilusiones.md).
- **Regiones:** los puntos «Por definir» de [diseno/mazmorra.md](diseno/mazmorra.md#resto-de-regiones): el personaje de la Cavidad, las fichas del Cazador, el Caballero, el Doctor y el Héroe, y los pesos. Falta también confirmar las interpretaciones de [decisiones/2026-12-30-eventos.md](decisiones/2026-12-30-eventos.md) y [decisiones/2026-12-30-progresion-regiones.md](decisiones/2026-12-30-progresion-regiones.md).
- **Fuentes de los nuevos efectos de estado:** los enemigos de cada región aplican Confuso, Huesos rotos, Envenenado, Gangrena, Ceguera y Quemadura; Paralizado no lo aplica todavía ningún enemigo, evento ni carta. Falta también confirmar las interpretaciones de [decisiones/2026-12-30-efectos-de-estado.md](decisiones/2026-12-30-efectos-de-estado.md).
- **Enemigos por región:** los puntos «Por definir» de [diseno/enemigos.md](diseno/enemigos.md) (dos nombres, el Habitante de las Cuevas frente al Habitante reclutable, el nombre del combate «Bestias», los efectos permanentes y Paralizado) y las interpretaciones de [decisiones/2026-12-31-enemigos-por-region.md](decisiones/2026-12-31-enemigos-por-region.md).
- **Armas:** confirmar las interpretaciones de [decisiones/2027-01-02-armas-y-cofres.md](decisiones/2027-01-02-armas-y-cofres.md).
- **Inmunidades de los enemigos:** decidido que algunos serán inmunes a ciertos estados, como Confuso, para contrapesar Llamar a la plaga. Falta elegir cuáles.
- **Copias desactivadas:** confirmar las interpretaciones de [decisiones/2027-01-02-copias-desactivadas.md](decisiones/2027-01-02-copias-desactivadas.md).
- **Accesorios y almas:** confirmar las interpretaciones de la decisión ([decisiones/2027-01-02-protecciones-y-accesorios.md](decisiones/2027-01-02-protecciones-y-accesorios.md)).
- **Armas de una y dos manos:** revisar más adelante qué significan. Propuesta: un arma a dos manos no admite Escudo y, a cambio, hace más daño o cuesta menos hambre.
- **Colección:** confirmar las interpretaciones de [decisiones/2027-01-02-coleccion.md](decisiones/2027-01-02-coleccion.md).
- **Balance:** los ajustes esperan a que estén las cartas de equipo, las habilidades y los hechizos que faltan (el bot aún no sabe usar hechizos). Después, cómo subir las victorias en fácil sin tocar medio y difícil, y si el jefe debe ser casi invencible cuando alcanza al grupo ([mediciones](#mediciones-de-balance)).
- **El Coloso:** las habilidades de su cuerpo y las interpretaciones de [decisiones/2027-01-01-coloso-tentaculos.md](decisiones/2027-01-01-coloso-tentaculos.md).
- **Ilustraciones:** confirmar las interpretaciones de [decisiones/2027-01-01-ilustraciones.md](decisiones/2027-01-01-ilustraciones.md).
- **Backend:** las decisiones de [tecnico/backend.md](tecnico/backend.md#decisiones-pendientes).
- **Título del juego:** por definir.
