# Arquitectura

## Enfoque técnico

Para el MVP, el juego es una aplicación cliente de una sola página, construida con **TypeScript, React, Vite y Tailwind CSS**, más CSS propio para las cartas, las escenas y las animaciones. Tailwind se usa para la distribución y los componentes sencillos; el CSS propio, para las cartas, la exploración en primera persona y las animaciones de combate. Así se acelera la interfaz sin limitar el estilo visual propio del juego.

No hace falta un servidor para validar el loop principal: la partida y sus puntuaciones pueden guardarse localmente en el navegador. El backend de usuarios y clasificaciones se incorporaría después, detrás de una interfaz de persistencia, para no acoplar las reglas del juego a un proveedor concreto ([backend.md](backend.md)).

La lógica de juego vive separada de React y de la presentación. El motor recibe el estado actual y una acción del jugador, valida la acción y devuelve el nuevo estado junto con los eventos que la interfaz debe animar. Así se pueden cambiar pantallas y efectos visuales sin duplicar reglas, y se puede probar el motor sin montar la interfaz.

## Estructura de carpetas

```text
src/
  app/
    App.tsx                 # composición de pantallas y navegación
    routes.ts               # estados/pantallas principales del MVP
  game/
    model/                  # tipos de partida, personaje, carta, sala y enemigo
    engine/                 # reglas puras y resolución de acciones
    content/                # cartas, equipo, consumibles, enemigos y salas
    generation/             # mapa, encuentros y eventos aleatorios
    run/                    # creación, avance y cierre de una partida
  features/
    exploration/            # mapa, escena, elecciones y «Mirar atrás»
    combat/                 # tablero, mano, objetivos y turno enemigo
    inventory/              # inventario general, equipo y mazos por personaje
    party/                  # integrantes y barras de supervivencia
    run-result/             # victoria, derrota, puntuación y ruta
    title/                  # pantalla de título y selección de dificultad
  components/               # botones, barras, tooltips, modal y carta reutilizables
  i18n/                     # textos traducibles
  state/                    # adaptador de estado de interfaz y comandos del juego
  persistence/              # guardado local, carga y migración de versión
  styles/                   # tokens, estilos globales y animaciones CSS
  assets/                   # ilustraciones, iconos, fuentes y audio
```

Los nombres son una guía, no una obligación de crear todos esos archivos desde el primer día; las carpetas se extraen cuando haya lógica suficiente para justificarlas.

## Límites entre módulos

- **Modelo y motor:** tipos y reglas sin dependencias de navegador, React o CSS. Las acciones incluyen jugar carta, terminar fase, elegir ruta, reclutar, equipar y usar consumible.
- **Contenido:** definiciones declarativas con identificadores estables. El contenido describe valores y efectos; el motor resuelve sus efectos mediante manejadores explícitos, evitando código de reglas disperso en componentes.
- **Generación:** recibe una semilla y produce un mapa y encuentros reproducibles. Guarda la semilla y el recorrido para mostrar la ruta final.
- **Estado de interfaz:** conserva el estado de la partida y el estado temporal de pantalla (modal abierto, carta seleccionada, animación). La selección visual no debe modificar reglas hasta que el jugador confirme una acción válida.
- **Presentación:** representa el estado y envía comandos al motor. No calcula daño, robo, azar, costes ni efectos de hambre o cordura por su cuenta.
- **Persistencia:** `persistence/store.ts` guarda un valor en `localStorage` bajo una clave versionada y lo valida al leerlo; lo usan los ajustes (`settings.ts`) y el bestiario (`bestiary.ts`). Serializa una versión explícita del estado de partida y de los resultados. Al cargar, valida y migra datos de versiones anteriores; las definiciones del catálogo se referencian por ID, no copiando componentes visuales al guardado.

## Cómo añadir un enemigo

Los enemigos son datos; el motor (`engine/combat.ts`) no conoce ningún enemigo por su nombre.

1. **Acciones** (`content/enemyActions.ts`): si la acción no existe, añádela a `ENEMY_ACTIONS` con su icono y su efecto. Los efectos disponibles son `attack` (daño, y opcionalmente probabilidad de fallo, sangrado, condición o cordura y hambre del objetivo; con daño 0 no hiere), `chance` (una tirada que elige entre dos efectos), `destroyOwnPart`, `stealCard`, `sanityAll` (cordura a todo el grupo), `heal` (a sí mismo o al enemigo más herido), `enrageAllies` (Grito de mando), `summon` (añade un enemigo si hay menos de tres en pie), `hide` (queda Oculto) y `nothing`. Añade su id a `EnemyActionId` en `model/types.ts` y su nombre en `enemyIntents` de `i18n/es.ts`. La descripción del tooltip se genera a partir del efecto; los textos propios del registro (`hit`, `miss`, `idle`, `selfHarm`) son opcionales. Solo un comportamiento nuevo, no cubierto por esos efectos, necesita un caso nuevo en `applyEnemyEffect`.
2. **Ficha** (`content/enemies.ts`): añade una entrada a `ENEMY_DEFINITIONS` con su categoría, su icono (la ilustración provisional del bestiario), la vida de cada parte, las acciones con su peso, la acción de Ira (`rageAction`, opcional) y el botín con sus pesos (`lootPool`, opcional). Los pesos son relativos: 33/33/33/1 equivale a 33%, 33%, 33% y 1%. Una parte con vida 0 no existe: no se muestra ni se puede apuntar, y sin cabeza el enemigo solo cae por el torso. Opcionales: `conditions` (estados con los que empieza cada combate, como Oculto), `rageOnPartLoss` (entra en Ira al perder una parte), `structure` (no actúa ni cuenta para ganar, como los pilares) y `onDefeat` (al caer, daña una parte de otra ficha y puede confundirla y enfurecerla, como la Purga).
3. **Encuentros** (`content/events.ts`): añade el enemigo a los `encounters` del evento de combate donde aparece, con su peso. Si un evento tiene un solo enemigo posible no se gasta tirada para elegirlo, de modo que las semillas existentes siguen dando las mismas partidas.

El bestiario incluye cualquier ficha que no sea una estructura (`BESTIARY_ENEMY_IDS`), sin más pasos.

El jefe perseguidor es una ficha más (`PURSUER_BOSS_ID`); `run/run.ts` lo prepara a partir de ella: `getBossEncounter` para la irrupción y `getBossRoomEncounter` para su sala, con los dos pilares.

## Cómo añadir una sección o un evento

Una sala es una **sección** (`RoomType`, el lugar) con un **evento** (`EventId`, lo que ocurre). Ambos se sortean al generar el mapa y quedan en `RoomNode.event`.

1. **Evento** (`content/events.ts`): añade su id a `EventId` (`model/types.ts`) y una entrada a `EVENT_DEFINITIONS` con su icono y su efecto: `combat` (`encounters` con sus pesos y, opcional, `reward`: el evento que queda en la sala al vencer), `food` (`pool` de consumibles y `extra` sobre la cantidad de la despensa), `item` (`pool` y cuántos se ofrecen, `offered`), `recruit` (`characters` que pueden salir), `whispers` o `nothing`. Sus textos van en `events` (`i18n/es.ts`).
2. **Sección** (`content/rooms.ts`): añade su id a `RoomType` y una entrada a `ROOM_DEFINITIONS` con su peso de generación (0 si no se sortea), su icono, las regiones donde aparece y sus `events` ponderados. Su nombre va en `rooms` (`i18n/es.ts`). **Añádela al final:** el orden del catálogo es el del sorteo, y cambiarlo altera los mapas de cada semilla.
3. Los mapas de textos exigen todas las secciones y eventos, así que `tsc` avisa si falta alguno; `rooms.test.ts` comprueba que los eventos, personajes y recompensas referenciados existen.
4. **Efecto nuevo**, solo si ninguno sirve: un `kind` en `EventEffect`, su caso en `getEventInteraction` y `resolveRoomInteraction` (`run/run.ts`) y su panel en `RoomInteractionPanel` (`features/exploration/ExplorationScreen.tsx`).

## Cómo añadir una región

1. **Tipo y nombre**: añade su id a `RegionId` (`model/types.ts`) y su nombre a `regions` (`i18n/es.ts`).
2. **Contenido** (`content/rooms.ts` y `content/events.ts`): sus secciones, con la región en `regions`, y sus eventos. Necesita al menos un evento de combate con enemigos; `rooms.test.ts` lo comprueba.
3. **Colores** (`styles/global.css`): una regla `:root[data-region="<id>"]` con su fondo (`--region-glow`, `--region-top`) y el giro de tono de la interfaz (`--ui-hue`, un número de grados sin unidad: con `deg` el color relativo es inválido y se pinta transparente). Los colores cálidos de la hoja se escriben como `oklch(from #hex l c calc(h + var(--ui-hue)))`, así que Prisiones (giro 0) conserva los originales; un color nuevo que deba seguir a la región usa esa misma forma. Las superficies oscuras (fondos de paneles, tarjetas y botones) se escriben como `color-mix(in srgb, <color>, var(--region-glow) var(--surface-mix))`: `--surface-mix` es `0%` en Prisiones y `30%` en las demás.
4. **Progresión** (`content/regions.ts`): añádela a las opciones de algún piso en `FLOOR_REGIONS`; cada entrada de la lista es un piso. Un piso con varias opciones gasta una tirada para sortear la suya, así que cambiar la lista altera los mapas de cada semilla.

## Cómo añadir un término de puntuación

1. **Id** (`model/types.ts`): añade su id a `ScoreTermId`.
2. **Regla** (`content/score.ts`): una entrada en `SCORE_TERMS` con sus puntos por unidad y una función `count(run)` que cuenta las unidades. El orden de la lista es el de la pantalla final. Los multiplicadores de dificultad están en `DIFFICULTY_SCORE_MULTIPLIERS`.
3. **Texto** (`i18n/es.ts`): su nombre en `score.terms`; el mapa exige todos los términos, así que `tsc` avisa si falta.

`run/score.ts` (`calculateScore`) suma los términos, aplica el multiplicador y redondea.

## Cómo añadir un personaje reclutable

1. **Textos** (`i18n/es.ts`, bloque `characters`): nombre, historia, cada línea y respuesta del diálogo, y las frases al reclutarlo y al rechazarlo.
2. **Ficha** (`content/characters.ts`): añade una entrada a `CHARACTER_DEFINITIONS` con su mazo inicial (ids de carta, con repeticiones), su peso y su diálogo. El diálogo es un mapa de nodos que empieza en `start`; cada respuesta puede llevar `effects` (`give` entrega una carta al inventario, `steal` roba cartas al azar del grupo), `next` (nodo siguiente) o `recruit: true` (intenta reclutarlo). Una respuesta sin `next` ni `recruit` termina la conversación y cuenta como rechazo.
3. **Requisitos** (`requirements`, opcional; sin él se usa el requisito por defecto): `giveRestore` (consumible de hambre o cordura; sin `amount`, el mínimo por piso), `giveCard` (una carta concreta), `floor` (piso, desde 0) y `encounters` (veces encontrado, contando la actual). Los de entrega consumen la carta que elige `getRecruitPayment` (la válida de menor valor, primero del inventario); los demás solo se comprueban.

Un evento de reclutamiento elige entre sus `characters` que aún no se han unido (o tienen `repeatable`), con peso `weight` + `ENCOUNTER_WEIGHT_BONUS` por encuentro anterior. Con un solo candidato no se gasta tirada.

## Flujo de una acción de combate

1. La interfaz envía un comando con la carta, el personaje que la juega y el objetivo elegido.
2. El motor comprueba fase, pertenencia de la carta, objetivo, recursos y límites del personaje.
3. Si la acción es válida, el motor actualiza un estado nuevo y produce eventos ordenados, por ejemplo `CardPlayed`, `DamageApplied` y `EnemyDefeated`.
4. La interfaz reproduce las animaciones de esos eventos y presenta el estado resultante. El turno enemigo y sus objetivos se resuelven desde el motor, con la semilla aleatoria de la partida.

Los eventos sirven para coordinar animación y registro; el estado guardado sigue siendo la fuente de verdad. Una animación interrumpida no debe cambiar el resultado mecánico de la acción.

## Estado y guardado

El estado de partida debe incluir dificultad, semilla, capa y sala actual, grafo generado, ruta recorrida, party, mazos y zonas de cartas, inventario, enemigos y sus partes, ronda, progreso del jefe y resultado. El estado de interfaz —por ejemplo, qué tooltip está abierto— no se guarda.

Para el prototipo se propone `localStorage` para resultados y preferencias, y `IndexedDB` para una partida en curso si se decide ofrecer reanudación. Si el MVP no necesita reanudar, se puede comenzar guardando solo resultados en `localStorage`. El guardado debe llevar un número de versión y limitarse a datos serializables; no se guardan funciones ni objetos de la interfaz.
