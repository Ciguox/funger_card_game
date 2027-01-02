# Arquitectura

## Enfoque técnico

Para el MVP, el juego es una aplicación cliente de una sola página, construida con **TypeScript, React y Vite**. Los estilos son CSS propio (`styles/global.css`), sin biblioteca de estilos.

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
    content/                # cartas, equipo, consumibles, enemigos, salas y valores ajustables (tuning.ts)
    generation/             # mapa, encuentros y eventos aleatorios
    run/                    # creación, avance y cierre de una partida
    balance/                # bot que juega partidas completas para medir el balance
  features/
    exploration/            # mapa, escena, elecciones y «Mirar atrás»
    combat/                 # tablero, mano, objetivos y turno enemigo
    inventory/              # inventario general, equipo y mazos por personaje
    party/                  # integrantes y barras de supervivencia
    run-result/             # victoria, derrota, puntuación y ruta
    title/                  # pantalla de título y selección de dificultad
  components/               # botones, barras, tooltips, modal y carta reutilizables
  i18n/                     # textos traducibles
  persistence/              # guardado local, carga y migración de versión
  styles/                   # tokens, estilos globales y animaciones CSS
  assets/
    images/
      environments/
        regions/            # fondos y capas propias de cada región
        rooms/              # ilustraciones de sala
        doors/              # puertas, reutilizables entre secciones
      characters/           # retratos de personajes
      enemies/
        prisons/
        caverns/
        thicket/
        mines/
        laboratory/
        core/
        boss/               # jefe perseguidor
        structures/         # pilares y otras estructuras
      cards/
        equipment/
        consumables/
      icons/
        status-effects/
        rooms/              # iconos de secciones y tipos de sala
        combat/             # intenciones, recursos y elementos de combate
    fonts/                  # fuentes, si se incorporan
    audio/                  # audio, si se incorpora
```

Los directorios de `assets/images/` agrupan recursos visuales por su función:

- `environments/regions/` contiene fondos y capas ambientales asociadas a los identificadores de `RegionId` (`prisons`, `caverns`, `thicket`, `mines`, `laboratory` y `core`). `environments/rooms/` contiene la ilustración de cada sección y `environments/doors/`, las puertas, que pueden compartir varias secciones.
- `characters/` contiene retratos de personajes jugables y reclutables.
- `enemies/` separa las fichas ilustradas por región. El Coloso va en `boss/` y los Pilares de contención u otras fichas que sean estructuras, en `structures/`.
- `cards/equipment/` y `cards/consumables/` contienen las ilustraciones de las cartas de equipo y de un solo uso, respectivamente.
- `icons/` se reserva para iconos pequeños de estados, secciones/salas e interfaz de combate; no para ilustraciones de tamaño completo.

Los nombres de archivo deben derivarse de identificadores estables del catálogo cuando exista uno (por ejemplo, `short_sword` o `shadow_stalker`), no de nombres traducidos. `components/art.ts` relaciona cada id con su archivo por el nombre; `src/game/content/` no conoce las imágenes, y no se guardan imágenes ni componentes visuales en el modelo o en el estado persistido. Las reglas siguen funcionando con sus iconos provisionales mientras no haya arte.

`fonts/` y `audio/` quedan como categorías posibles ya contempladas, no como parte de esta estructura de imágenes. Los directorios son una guía para organizar recursos y pueden permanecer vacíos hasta que se incorpore arte; no hace falta crear un directorio por cada personaje o carta.

## Límites entre módulos

- **Modelo y motor:** tipos y reglas sin dependencias de navegador, React o CSS. Las acciones incluyen jugar carta, terminar fase, elegir ruta, reclutar, equipar y usar consumible.
- **Contenido:** definiciones declarativas con identificadores estables. El contenido describe valores y efectos; el motor resuelve sus efectos mediante manejadores explícitos, evitando código de reglas disperso en componentes.
- **Generación:** recibe una semilla y produce un mapa y encuentros reproducibles. Guarda la semilla y el recorrido para mostrar la ruta final.
- **Estado de interfaz:** conserva el estado de la partida y el estado temporal de pantalla (modal abierto, carta seleccionada, animación). La selección visual no debe modificar reglas hasta que el jugador confirme una acción válida.
- **Presentación:** representa el estado y envía comandos al motor. No calcula daño, robo, azar, costes ni efectos de hambre o cordura por su cuenta.
- **Persistencia:** `persistence/store.ts` guarda un valor en `localStorage` bajo una clave versionada y lo valida al leerlo; lo usan los ajustes (`settings.ts`), el bestiario (`bestiary.ts`), las cartas descubiertas (`collection.ts`) y la partida en curso (`savedRun.ts`). Serializa una versión explícita del estado de partida y de los resultados. Al cargar, valida y migra datos de versiones anteriores; las definiciones del catálogo se referencian por ID, no copiando componentes visuales al guardado.

## Cómo añadir un enemigo

Los enemigos son datos; el motor (`engine/combat.ts`) no conoce ningún enemigo por su nombre.

1. **Acciones** (`content/enemyActions.ts`): si la acción no existe, añádela a `ENEMY_ACTIONS` con su icono y su efecto. Los efectos disponibles son `attack` (daño, y opcionalmente probabilidad de fallo, sangrado, condición o cordura y hambre del objetivo; con daño 0 no hiere), `chance` (una tirada que elige entre dos efectos), `destroyOwnPart`, `stealCard`, `sanityAll` (cordura a todo el grupo), `heal` (a sí mismo o al enemigo más herido), `enrageAllies` (Grito de mando), `summon` (añade un enemigo si hay menos de tres en pie), `hide` (queda Oculto) y `nothing`. Añade su id a `EnemyActionId` en `model/types.ts` y su nombre en `enemyIntents` de `i18n/es.ts`. La descripción del tooltip se genera a partir del efecto; los textos propios del registro (`hit`, `miss`, `idle`, `selfHarm`) son opcionales. Solo un comportamiento nuevo, no cubierto por esos efectos, necesita un caso nuevo en `applyEnemyEffect`.
2. **Ficha** (`content/enemies.ts`): añade una entrada a `ENEMY_DEFINITIONS` con su categoría, su icono (la ilustración provisional del bestiario), la vida de cada parte, las acciones con su peso, la acción de Ira (`rageAction`, opcional) y el botín con sus pesos (`lootPool`, opcional). Los pesos son relativos: 33/33/33/1 equivale a 33%, 33%, 33% y 1%. Una parte con vida 0 no existe: no se muestra ni se puede apuntar, y sin cabeza el enemigo solo cae por el torso. Opcionales: `conditions` (estados con los que empieza cada combate, como Oculto), `rageOnPartLoss` (entra en Ira al perder una parte), `structure` (no actúa ni cuenta para ganar, como los pilares) `onDefeat` (al caer, daña una parte de otra ficha y puede cortarle las extremidades, como la Purga), y `limbs` y `limb` (extremidades).
3. **Encuentros** (`content/events.ts`): añade el enemigo a los `encounters` del evento de combate donde aparece, con su peso. Si un evento tiene un solo enemigo posible no se gasta tirada para elegirlo, de modo que las semillas existentes siguen dando las mismas partidas.

**Extremidades:** un enemigo puede llevar otras fichas en `limbs`, como los tentáculos del Coloso. El motor las añade al combate junto a él (`hostId`), cada una con su vida y su intención; no cuentan para ganar. La ficha de una extremidad tiene una sola parte (`torso`), sus acciones y `limb`, con los turnos de recarga, de recarga inicial y de regeneración. La pantalla de combate coloca hasta cuatro, una por esquina, en el orden de `limbs`. En las ilusiones solo se copian las extremidades; `isLimbBehind` indica cuál se ve detrás.

El bestiario incluye cualquier ficha que no sea una estructura ni una extremidad (`BESTIARY_ENEMY_IDS`), sin más pasos. Su ilustración se añade aparte ([Cómo añadir una ilustración](#cómo-añadir-una-ilustración)).

El jefe perseguidor es una ficha más (`PURSUER_BOSS_ID`); `run/run.ts` lo prepara a partir de ella: `getBossEncounter` para la irrupción y `getBossRoomEncounter` para su sala, con los dos pilares.

## Cómo añadir una carta

1. **Ficha** (`content/cards.ts`): una entrada en `CARD_DEFINITIONS`, con su nombre y su descripción en `cards` (`i18n/es.ts`). Es un ataque, un bloqueo, una recuperación, una invocación (`summon`), una conversión de enemigos (`raise`) un señuelo (`lure`), un robo de botín (`steal`) o una habilidad (`skill`, con su `effect` y, opcionales, `innate` y `oncePerCombat`). Un bloqueo combina en `defense` armadura, cargas, `mindArmor` (armadura mental) y `prevents` (estados que evita). Una recuperación con `sanityCost` es un hechizo, y con `wholeParty` actúa sobre todo el grupo. Un ataque admite, además de la familia (`family`), el daño, el coste y el bonus a la cabeza: `maxDamage` (una moneda decide entre los dos daños), `missChance`, `bleed`, `condition` (un estado, con su probabilidad), `extraTargets` (partes al azar), `allEnemies` (también el torso de los demás), `destroys` (solo apunta a una parte y la destruye), `drawCards`, `heal`, `feeds`, `sanityCost` y `unerring` (hechizos) y `exclusive` (no admite otras armas en el mazo; lo comprueba `engine/deck.ts`).
2. **Equipo** (`content/items.ts`): su límite en `EQUIPMENT_COPY_LIMITS`, que es lo que la convierte en equipo y también las copias que se reciben al encontrarla (`getFoundCopies`).
3. **Consumible**: su id en `ConsumableId` (`model/types.ts`) y en las listas de `content/items.ts` donde deba salir.
4. **Dónde se consigue**: `CHEST_WEAPONS` para los cofres, `ARMORY_EQUIPMENT` para la Armería, la `pool` de un evento, el `lootPool` de un enemigo o el `betrayalReward` de un personaje. Cambiar una lista altera lo que sale con cada semilla.
5. **Icono**: su emoji en `components/CardIcon.tsx`.
6. Sube `CONTENT_VERSION` (`content/version.ts`).

Los compañeros que invocan los hechizos están en `content/companions.ts`. Su estado es un `CharacterState` con `companion`; una barra con máximo 0 es una que no tiene. Sus cartas llevan `singleUse` en cada copia, no en la ficha.

Las copias desactivadas de un integrante están en `inactive`, fuera de `deck`: para contar todo lo que lleva, usa `getDeckCards` o `getMemberCards` (`engine/accessories.ts`). Las cartas que no se pueden quitar las decide `isPermanent` (`content/items.ts`), a partir de las listas de hechizos y habilidades.

Un accesorio es una carta de clase `accessory` con sus `effects`. Se lleva en `accessories`, no en `deck`, y `engine/accessories.ts` responde qué efectos tiene un integrante. Para sumar uno basta con su ficha, su límite de copias y su sitio en `CHEST_ACCESSORIES`; un alma lleva además `soul`, su color en `components/CardIcon.tsx` y su sitio en `SOULS`; un efecto nuevo se añade a `AccessoryEffects` y se consulta donde actúe.

La colección incluye cualquier carta del catálogo, sin más pasos.

## Cómo añadir una ilustración

Basta con guardar la imagen, en WebP (recomendado) o PNG, en su carpeta con el nombre adecuado; `components/art.ts` lo encuentra solo. Sin archivo, las regiones y las puertas usan su ilustración de respaldo (`default`), y lo demás, el emoji.

| Qué | Archivo en `assets/images/` | Tamaño recomendado | Dónde se ve |
| --- | --- | --- | --- |
| Enemigo por partes | `enemies/<carpeta>/<id>_head.webp`, `<id>_torso.webp`, `<id>_legs.webp` | 540 × 800 | Combate |
| Enemigo entero | `enemies/<carpeta>/<id>.webp` | 800 × 1200 | Bestiario |
| El jefe al mirar atrás | `boss/colosus_far.webp` y, con el mismo lienzo, `boss/colosus_far_eyes.webp`, asignadas en `ENEMY_FILES`; los ojos deben seguir en el mismo punto, al que se ancla la vista (`.look-back-pursuer`) | 477 × 707; mejor el doble | «Mirar atrás» |
| Extremidades de un enemigo | Una capa para el cuerpo y otra por extremidad, asignadas en `ENEMY_FILES` (`components/art.ts`); el Coloso usa `boss/colosus_body.webp` y `boss/colosus_tentacle_1…4.webp`, y `boss/colosus.webp` entero | 745 × 708 | Combate y bestiario |
| Fondo de región | `environments/regions/<región>.webp` | 1920 × 1080 | Fondo de página en exploración y combate |
| Escena de región | `environments/regions/<región>_clear.webp`; sin ella se usa el fondo | 1920 × 1080 | Detrás de las rutas y de los enemigos |
| Puerta o paso | `environments/doors/<nombre>.webp`, asignada a sus secciones en `ROOM_DOORS` (`components/art.ts`) | 480 × 710 | Salidas de la escena |
| Personaje | `characters/<id>.webp`, con el id de `CHARACTER_DEFINITIONS`; el inicial usa `thief.webp` (`CHARACTER_FILES` en `components/art.ts`) | 480 × 710, con la cara centrada a un 20 % del alto | Tarjeta de party y ventana de reclutamiento |
| Evento | `environments/rooms/<evento>.webp`; por ahora, solo `altar` | 480 × 710 | Modal del Altar |
| Sala | `environments/rooms/<tipo de sala>.webp` (por ejemplo, `prisons_cell`) | 400 × 400 | Modal de la sala |

- Los ids son los de `ENEMY_DEFINITIONS`, `RegionId` y `RoomType`. La subcarpeta de un enemigo es solo para ordenar: el nombre del archivo no puede repetirse entre ellas.
- Dibuja al enemigo una sola vez, en vertical y con proporción 2:3 (por ejemplo, 1600 × 2400), llenando casi todo el lienzo; de ese original salen la imagen entera y las capas.
- Si un enemigo solo tiene una de las dos formas, se usa esa en ambos sitios.
- Las capas de un enemigo comparten **el mismo lienzo** y tienen fondo transparente. Se apilan torso, piernas y cabeza, de atrás adelante: lo que se vea al perder las piernas (los muñones) se dibuja en la capa del torso.
- Una puerta se dibuja de frente, llenando el lienzo y con fondo transparente; la perspectiva la pone el juego. Lo que quede transparente, como el hueco entre barrotes, se ve oscuro. Un paso sin hoja (el de respaldo, las escaleras) se dibuja con su hueco ya relleno y se indica en `getDoorArt`.
- Un personaje se dibuja de cuerpo entero, con la cabeza cerca del centro y a un 15–25% del borde superior: la tarjeta encuadra de la cabeza a la cintura.
- Las ilustraciones de respaldo son `environments/regions/default.png` y `environments/doors/default.webp`; no las borres. La de región es transparente y se ve sobre el color de la región (`--region-backdrop`), así que sirve también de plantilla de perspectiva.
- **Todas las escenas de región comparten la perspectiva de `prisons_clear`**, para que las puertas encajen en sus paredes. En un lienzo de 1920 × 1080: punto de fuga en (960, 387); el suelo se une a las paredes en las líneas de (829, 435) a (0, 736) y de (1091, 435) a (1920, 736); la pared del fondo ocupa de x = 833 a 1086 y de y = 150 a 430. En exploración solo se ve la franja de y = 90 a 800.
- Al perder una parte desaparece su capa. Una imagen entera no cambia con el daño.

## Cómo añadir una sección o un evento

Una sala es una **sección** (`RoomType`, el lugar) con un **evento** (`EventId`, lo que ocurre). Ambos se sortean al generar el mapa y quedan en `RoomNode.event`.

1. **Evento** (`content/events.ts`): añade su id a `EventId` (`model/types.ts`) y una entrada a `EVENT_DEFINITIONS` con su icono y su efecto: `combat` (`encounters` con sus pesos y, opcional, `reward`: el evento que queda en la sala al vencer), `food` (`pool` de consumibles y `extra` sobre la cantidad de la despensa), `item` (`pool`, de la que sale uno al azar), `recruit` (`characters` que pueden salir), `ritual` (`pool` de hechizos y `offered`), `tome` (`pool` de habilidades), `altar`, `whispers` o `nothing`. Sus textos van en `events` (`i18n/es.ts`).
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

Un evento de reclutamiento elige entre sus `characters` que aún no se han unido (o tienen `repeatable`), con peso `weight` + `TUNING.recruitment.encounterWeightBonus` por encuentro anterior. Con un solo candidato no se gasta tirada.

## Flujo de una acción de combate

1. La interfaz envía un comando con la carta, el personaje que la juega y el objetivo elegido.
2. El motor comprueba fase, pertenencia de la carta, objetivo, recursos y límites del personaje.
3. Si la acción es válida, el motor actualiza un estado nuevo y produce eventos ordenados, por ejemplo `CardPlayed`, `DamageApplied` y `EnemyDefeated`.
4. La interfaz reproduce las animaciones de esos eventos y presenta el estado resultante. El turno enemigo y sus objetivos se resuelven desde el motor, con la semilla aleatoria de la partida.

Los eventos sirven para coordinar animación y registro; el estado guardado sigue siendo la fuente de verdad. Una animación interrumpida no debe cambiar el resultado mecánico de la acción.

## Estado y guardado

El estado de partida debe incluir dificultad, semilla, capa y sala actual, grafo generado, ruta recorrida, party, mazos y zonas de cartas, inventario, enemigos y sus partes, ronda, progreso del jefe y resultado. El estado de interfaz —por ejemplo, qué tooltip está abierto— no se guarda.

`savedRun.ts` guarda el `RunState` en `localStorage` tras cada cambio. El estado interno de un combate (`CombatState`) no se guarda: se guarda la partida al empezar el combate y este se repite con la misma semilla. **Al cambiar la forma de `RunState` hay que subir `SAVE_VERSION`**; de momento no hay migraciones y las partidas de otra versión se descartan, igual que las que nombran contenido que ya no existe. Esc se atiende con `components/useEscape.ts`, que lo entrega solo a la última ventana abierta.

Cada almacén se declara en `createStore` como `"progress"` o `"preferences"`. Los de progreso los borra el reinicio completo de los ajustes (`resetProgress`), sin tener que registrarlos en ningún otro sitio; al añadir uno, actualiza también su texto (`settings.resetHint`).

El guardado debe llevar un número de versión y limitarse a datos serializables; no se guardan funciones ni objetos de la interfaz.
