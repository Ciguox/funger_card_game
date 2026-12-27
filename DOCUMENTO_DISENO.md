# Documento de diseño del juego

> **Estado:** borrador de diseño del MVP  
> **Título provisional:** por definir  
> **Género:** roguelite deckbuilder  
> **Plataforma:** navegador

## 1. Concepto

Un roguelite de construcción de mazos sobre un grupo de aventureros que desciende por una mazmorra. En el camino, el jugador combate monstruos, atraviesa eventos y encuentra objetos y cartas. La supervivencia depende tanto de ganar los combates como de administrar la vida, el hambre y la cordura de cada integrante.

La meta de una partida es llegar lo más profundo posible en la mazmorra y, finalmente, alcanzar su punto más profundo.

## 2. Referentes

- **Slay the Spire:** construcción de mazos y progresión roguelite.
- **Fear & Hunger:** supervivencia, vulnerabilidad y enemigos con partes del cuerpo.
- **Darkest Dungeon:** descenso a una mazmorra y presión sobre los recursos del grupo.

Estos referentes sirven como inspiración; el juego tendrá reglas e identidad propias.

## 3. Pilares de diseño

1. **Supervivencia del grupo:** cada personaje tiene necesidades y puede morir; la expedición continúa mientras quede alguien con vida.
2. **Combate táctico con cartas:** elegir qué recursos gastar y qué partes del enemigo atacar.
3. **Riesgo y recompensa:** cada sala puede ofrecer un combate, un evento o recursos para continuar el descenso.
4. **Decisiones de ruta:** después de superar una sala, elegir por dónde avanzar.

## 4. Loop de juego

1. El jugador desciende hasta una sala.
2. La sala presenta un combate, un evento o una oportunidad de obtener objetos.
3. Si hay combate, el jugador utiliza cartas y administra los recursos de sus personajes.
4. Al superar el encuentro o evento, puede saquear la sala o al enemigo y obtener recompensas, como cartas.
5. El jugador elige una ruta disponible y continúa el descenso.
6. La partida termina cuando el grupo alcanza el objetivo final o todos sus integrantes mueren.

## 5. Grupo y supervivencia

- El jugador elige uno de **cuatro personajes iniciales**, cada uno con un mazo de inicio distinto. Para el primer prototipo solo se desarrollará el primer personaje.
- La partida comienza con el personaje elegido y se pueden reclutar más hasta un máximo de **cuatro** integrantes en la party.
- En el MVP, reclutar requiere cubrir **1 punto de hambre o 1 punto de cordura** del aliado; el consumible ofrecido se consume y el nuevo integrante se une con sus tres barras al máximo. Más adelante, la dificultad podrá escalar con la profundidad.
- Cada personaje tiene tres barras independientes:
  - **Vida:** al llegar a cero, el personaje muere.
  - **Hambre:** al llegar a cero, el personaje inflige la mitad de daño. Cada carta que debería consumir hambre reduce su vida máxima en su lugar, y la vida actual se ajusta al nuevo máximo.
  - **Cordura:** al llegar a cero, empieza un contador de salas. Si no recupera cordura en las tres salas siguientes, el personaje entra en pánico, huye hacia las profundidades con las cartas que llevaba y abandona la party. Mientras esté sin cordura, sus ataques pueden generar ilusiones durante el combate.
- Los efectos de hambre y cordura se aplican a cada personaje por separado.
- Las tres barras empiezan en **10** y tienen un máximo inicial de **10**. Cada dos salas, cada integrante pierde **1 punto de hambre y 1 de cordura**.
- Si el hambre reduce la vida máxima de un personaje a cero, muere de inanición.
- La vida máxima perdida por inanición no se puede recuperar.
- Si un personaje muere de inanición y queda otro integrante vivo, se convierte en una carta consumible de carne (cecina), que recupera 4 de hambre. Durante un combate aparece directamente en la mano; fuera del combate va al inventario.
- Los consumibles no pueden elevar una barra por encima de su máximo actual. El personaje reclutado se une con sus tres barras al máximo.
- La expedición puede continuar mientras al menos un integrante siga vivo.
- La vida, el hambre y la cordura se recuperan mediante objetos consumibles.

## 6. Combate

### Enemigos

- En un combate puede haber hasta **tres enemigos**.
- Los enemigos suelen tener tres partes del cuerpo: **cabeza, torso y piernas**.
- Las dos piernas forman una única parte; el jugador elige entre tres objetivos: cabeza, torso y piernas.
- Cada parte tiene su propia barra de vida. Sus valores dependen del enemigo.
- Destruir las piernas garantiza que los ataques posteriores acierten en la cabeza.
- Cuando la vida de la cabeza o del torso llega a cero, ese enemigo es derrotado; el combate termina cuando todos los enemigos han caído.

### Enemigos del MVP

| Enemigo | Cabeza | Torso | Piernas | Acciones |
| --- | ---: | ---: | ---: | --- |
| Zombi | 1 | 6 | 3 | **Ataque:** 2 de daño. **Lamento:** sin efecto. **Desgarro:** 2 de daño y aplica sangrado, que causa 1 de daño por fase del jugador hasta terminar el combate o hasta que se use Vendas. |
| Guardia | 5 | 40 | 10 | **Tajo:** 4 de daño. **Destrozo:** 50% de probabilidad de causar 6 de daño; 50% de destruir las propias piernas del guardia. **Soborno:** retira al azar una carta del mazo de robo y reduce en 1 la siguiente mano del personaje afectado (roba 2 en vez de 3). La carta se muestra y vuelve al mazo al terminar el combate. Cada guardia puede robar hasta 3 cartas. Si no queda ninguna carta disponible después de reciclar el descarte, el guardia recibe **Ira**. |

### Precisión y partes del cuerpo

- Atacar directamente a la cabeza normalmente requiere obtener **20** en una tirada de dado de 20 caras, una probabilidad de **1 entre 20**.
- La Daga da **+10 a la tirada** al apuntar a la cabeza: con el modificador, un resultado de 10 o más acierta (11 de 20 resultados posibles).
- Destruir las piernas elimina esta probabilidad y garantiza los ataques a la cabeza.

### Turnos y selección de objetivos

- El combate alterna entre la **fase del jugador** y la **fase de los enemigos** hasta que uno de los bandos es derrotado.
- Al inicio de cada fase del jugador, se roban las cartas de los personajes.
- Al seleccionar una carta, el jugador indica quién la utiliza y elige su objetivo mediante una flecha visual. Esto permite, por ejemplo, que un personaje use comida sobre otro.
- No hay límite de cartas jugadas por fase: se pueden jugar todas las cartas de la mano. El jugador puede terminar su fase cuando quiera; las cartas no jugadas permanecen en la mano y, si se agotan, debe pasar a la fase enemiga.
- Al inicio de cada fase del jugador, cada enemigo elige al azar a su objetivo entre los personajes vivos y prepara su acción. Se muestra el icono de la acción, pero no el objetivo; al pasar a la fase enemiga, los enemigos actúan de izquierda a derecha.
- Las acciones se identifican inicialmente con emojis. Al pasar el cursor sobre el icono, un tooltip explica el efecto.
- En el MVP, cada enemigo elige una acción por fase enemiga: cada una de sus tres acciones tiene un **33%** de probabilidad y **Pánico** tiene un **1%** (no hace nada).
- **Ira:** si un guardia no puede robar una carta, en su siguiente fase enemiga siempre usa **Cólera**, inflige el doble de daño y su imagen toma un tinte rojo. Cólera tiene un **50%** de probabilidad de fallar. Para el MVP, se propone que su daño base sea igual al de Tajo (4), por lo que Ira causaría 8 de daño si acierta.
- Los enemigos ilusorios no atacan. Al seleccionar una carta de ataque de un personaje sin cordura, aparece una copia ilusoria de cada enemigo real y se mezclan con ellos. La animación muestra las copias deslizándose, separándose, agrupándose en el centro y distribuyéndose de forma equidistante por el área enemiga.
- Si el ataque apunta a una ilusión, falla y esa ilusión desaparece. Las ilusiones también desaparecen si el personaje afectado ya no tiene cartas de ataque en la mano o si se selecciona una carta de otro personaje; los enemigos reales vuelven a sus posiciones. Si se selecciona después otra carta de ataque del personaje sin cordura, las ilusiones vuelven a aparecer con la animación.

## 7. Cartas y recursos

### Tipos de carta

- **Ataque:** las cartas de ataque no consumibles cuestan **1 de hambre**.
- **Hechizo:** sería un ataque que consume cordura, pero se deja fuera del MVP.
- **Bloqueo:** no consume recursos.
- **Consumible:** produce efectos variados, como recuperar cordura, hambre o vida, o realizar ataques adicionales.

### Robo de cartas

- Cada personaje tiene su propio mazo, con un máximo de **15 cartas**.
- Los mazos de cada personaje se mezclan por separado. Al inicio de cada fase del jugador, cada personaje roba hasta **tres cartas** de su propio mazo; si su mazo contiene menos de tres, roba las disponibles.
- Las cartas robadas forman una mano común para el jugador, representada en el tercio inferior de la pantalla. Por tanto, más personajes vivos implican más cartas en la mano.
- Las cartas jugadas van al mazo de descartes. Cuando se agota el mazo de robo, se baraja el descarte para formar uno nuevo. Las cartas consumibles desaparecen al usarse.
- Si el mazo de robo no tiene cartas suficientes para completar una mano de tres, pero quedan cartas en el descarte, se baraja el descarte y se roban las restantes. Si el mazo completo tiene menos de tres cartas, se roban las disponibles.
- Al terminar el combate, todas las cartas no consumidas vuelven al mazo del personaje. Las cartas consumidas desaparecen.
- Los consumibles se guardan en el inventario general y se pueden equipar para un combate. Una vez equipados, cuentan para el límite de **15 cartas** del personaje. El inventario admite hasta **99 cartas**.
- En el menú de inventario se puede consultar el mazo de cada personaje y ver sus cartas en el orden en que se incorporaron.
- El equipamiento define el efecto de las cartas de ataque y bloqueo y cuántas copias puede aportar al mazo. Mientras una pieza de equipo siga equipada, debe conservar al menos una copia de sus cartas; al retirar todas, se desequipa y vuelve al inventario general.

### Equipamiento inicial

| Equipamiento | Efecto | Copias máximas por mazo |
| --- | --- | ---: |
| Espada corta | Ataque de 4 de daño | 3 |
| Bloqueo inicial | Reduce a la mitad el daño recibido | 3 |
| Espada larga | Ataque de 6 de daño | 4 |
| Escudo | Reduce en 2 el daño recibido | 4 |

El primer personaje empieza con **3 cartas de espada corta**, **3 cartas de bloqueo inicial**, **2 cervezas** y **2 patatas** equipadas para el combate: **10 cartas** en total. El aliado reclutable del MVP usa las mismas seis cartas de equipo, pero no empieza con consumibles.

Las cartas defensivas se aplican en este orden: primero la reducción porcentual (truncando el resultado hacia abajo) y después la reducción directa. El daño recibido no puede ser inferior a cero.

Para representar el equipo en la interfaz, sus copias pueden mostrarse como cartas ligeramente apiladas. Al seleccionar una copia se marca como no equipada y se actualiza un contador del mazo; al retirar la última copia, el equipo vuelve al inventario general.

### Consumibles iniciales

| Consumible | Efecto |
| --- | --- |
| Cerveza | Recupera 2 de cordura |
| Vino | Recupera 4 de cordura |
| Whisky | Recupera 6 de cordura |
| Patata | Recupera 2 de hambre |
| Carne (cecina) | Recupera 4 de hambre |
| Guiso | Recupera 6 de hambre |
| Vendas | Recupera 2 de vida actual y elimina el sangrado |
| Daga | Ataque consumible de 5 de daño; +10 a la tirada al apuntar a la cabeza |

Se contemplan **tres cartas de cada tipo de consumible** para el contenido inicial. Los consumibles son objetos de un solo uso; la vida máxima no se puede recuperar.

## 8. Salas, recompensas y rutas

- La mazmorra se representa como un mapa virtual de salas conectadas; el jugador elige entre las rutas disponibles.
- Tipos de sala iniciales:
  - **Pasillo con combate.**
  - **Pasillo sin combate.**
  - **Despensa:** sin combate; ofrece comida.
  - **Celda con combate.**
  - **Celda sin combate:** ofrece una Daga consumible.
  - **Celda de reclutamiento:** contiene un aliado que requiere consumibles para unirse.
- Para el MVP, el aliado pide 1 punto de hambre o 1 de cordura. Se consume el objeto utilizado para cubrir esa necesidad y el personaje se incorpora con vida, hambre y cordura al máximo.
- Después de cada combate o evento, el jugador puede saquear la sala o al enemigo. Las recompensas pueden incluir cartas y objetos.
- Entre salas, el jugador puede modificar los mazos y elegir los consumibles que lleva.

### Propuesta inicial para generar mapas

Para el MVP, generar un grafo de **tres capas y entre cuatro y seis salas por capa**, sin contar la entrada ni la sala final del jefe. Esto da un total de 12 a 18 salas intermedias y permite probar elecciones de ruta sin crear todavía un laberinto libre.

**Pesos iniciales propuestos para el tipo de sala:**

| Tipo de sala | Probabilidad inicial |
| --- | ---: |
| Pasillo con combate | 25% |
| Pasillo sin combate | 15% |
| Despensa | 15% |
| Celda con combate | 25% |
| Celda con Daga consumible | 10% |
| Celda de reclutamiento | 10% |
| **Total** | **100%** |

Los porcentajes son pesos de partida para el prototipo, no valores de balance. Para evitar partidas sin recursos ni combates, se propone garantizar al menos una sala de combate y una oportunidad de conseguir comida en el mapa; esa garantía puede alterar los porcentajes efectivos.

**Reglas de conexión propuestas:**

1. Crear entre cuatro y seis salas en cada una de las tres capas, para un total de 12 a 18 salas intermedias.
2. Conectar la entrada con todas las salas de la primera capa y cada sala con una o dos salas de la capa siguiente. Garantizar que todas las salas de la siguiente capa tengan al menos una conexión entrante.
3. Garantizar que cada sala sea alcanzable desde la entrada y que desde ella exista un camino hasta el jefe; no crear callejones sin salida ni conexiones hacia capas anteriores.
4. Evitar salas de reclutamiento consecutivas. Guardar la semilla de generación y la secuencia de nodos visitados para reproducir el mapa y animar la ruta al terminar la partida.

**Eventos del MVP:** en un pasillo sin combate, el resultado es vacío en el 50% de los casos; el otro 50% se divide por igual entre estos eventos:

- **Susurros:** gastar 1 punto de cordura de un personaje para revelar los tipos de sala de la capa siguiente, o ignorar el susurro.
- **Alijo abandonado:** elegir uno de dos consumibles aleatorios, respetando el límite de 99 objetos del inventario.

Los pesos de sala y los eventos anteriores quedan aceptados como propuesta inicial para el MVP y se podrán ajustar según las pruebas. En un mapa de prueba se incluirá al menos una sala de cada tipo para verificar todos los casos, aunque no todas las partidas generadas tengan que incluirlos.

### Presentación de exploración e inventario

- La exploración se muestra en primera persona; las opciones de ruta se representan como puertas o pasillos.
- Para el MVP, se recomienda representar el entorno con ilustraciones 2D por capas y transiciones CSS, en lugar de crear un entorno 3D completo.
- **Mirar atrás** está disponible durante la exploración y el combate. Activa una animación de giro de cabeza y muestra un pasillo oscuro con el jefe al fondo: al principio solo se ven sus ojos, y la imagen aumenta de tamaño y nitidez conforme avanzan las rondas de combate.
- El inventario se presenta en cinco filas: una para el inventario general y una por cada uno de los cuatro personajes. Si falta un personaje, su fila vacía se conserva como plantilla con borde discontinuo.
- Cada fila de personaje muestra su retrato en la primera columna y sus barras en la última: vida, hambre y **cordura**.
- El menú se puede cerrar con una **X** en la esquina superior derecha o pulsando **Esc**.

### Jefe perseguidor

- El jefe final está determinado desde el inicio de la partida y persigue al grupo durante la exploración.
- Para el MVP, usa las acciones del guardia y triplica la vida de cada parte: **15 en la cabeza, 120 en el torso y 30 en las piernas**.
- Cada ronda completa de jugador y enemigos acerca al jefe. Al alcanzar el límite de la dificultad, irrumpe durante la siguiente fase enemiga, derrota a los enemigos presentes y ocupa su lugar en el combate.
- **Límite inicial propuesto para probar:** 99 rondas en fácil, 10 en medio y 6 en difícil. Se debe ajustar con pruebas de duración de combate; el contador solo se reinicia al terminar el encuentro.

## 9. Derrota y final de partida

- Un personaje con cero de vida muere.
- La partida continúa mientras quede al menos un personaje vivo.
- Si todos los personajes mueren, termina el descenso.
- La victoria consiste en llegar a la sala final del mapa y derrotar al jefe perseguidor.
- Si un personaje entra en pánico y huye, abandona la party y se lleva las cartas que tenía consigo.

## 10. Plataforma y funciones futuras

El juego se desarrollará para navegador. La versión final contará con:

- Sistema de usuarios.
- Tabla de clasificación (*leaderboard*).
- Rankings.

**Estilos recomendados para el MVP:** usar **Tailwind CSS** para distribución y componentes sencillos, con CSS personalizado para las cartas, la exploración en primera persona y las animaciones de combate. Así se acelera la interfaz sin limitar el estilo visual propio del juego.

El alcance exacto de estas funciones —por ejemplo, qué estadísticas se clasifican y cómo se guardan las partidas— queda por definir.

## 11. Puntuación

- Al terminar una partida, se registra la puntuación tanto si el grupo muere como si derrota al jefe final.
- **Puntuación provisional:** sumar la vida, el hambre y la cordura actuales de los personajes que siguen en la party, más las cartas no usadas que conservan en sus mazos y en el inventario. Cada consumible no usado vale 1 punto (por ejemplo, 20 patatas valen 20 puntos). Cada pieza de equipo vale 1 punto (por ejemplo, dos espadas largas valen 2 puntos), sin sumar otra vez las copias de ataque o bloqueo que aporta. El equipo inicial también cuenta.
- Los personajes muertos o huidos no aportan sus barras ni sus cartas a la puntuación, pero se registra por separado cuántos murieron y cuántos huyeron.
- También se guardan la profundidad alcanzada y la ruta elegida. Al consultar el resultado, se podrá mostrar la ruta con una animación de una línea avanzando por los nodos recorridos.

## 12. Alcance del MVP y decisiones pendientes

### Alcance confirmado para el MVP

- Un personaje jugable: el primero de los cuatro personajes iniciales previstos.
- Un personaje reclutable que es una copia del inicial: tres cartas de espada corta y tres de bloqueo, sin consumibles.
- Los dos enemigos definidos: zombi y guardia.
- El jefe final reutiliza al guardia y triplica los puntos de vida de cada parte.
- Una sala de cada uno de los seis tipos establecidos.
- Todos los consumibles y piezas de equipamiento definidos en este documento, incluidas las Vendas, la Daga y la carne (cecina), que recupera 4 de hambre.
- Las tres dificultades: fácil, medio y difícil. Para el prototipo solo cambian el límite de rondas antes de que irrumpa el jefe.
- Un mapa generado de tres capas y de cuatro a seis salas por capa (12–18 salas intermedias), con la entrada y la sala final del jefe aparte.
- Los eventos y probabilidades propuestos en la sección 8.
- La interfaz simplificada de exploración en primera persona, inventario y «Mirar atrás», usando Tailwind CSS y animaciones CSS personalizadas.

### Valores provisionales para validar durante las pruebas

1. **Cólera:** se propone un daño base de 4 (doblado a 8 por Ira) y un 50% de probabilidad de fallar; validar este balance durante las pruebas.
2. **Daga:** la bonificación de +10 se interpreta como modificador a la tirada de precisión. Con un 20 natural necesario para acertar en la cabeza, la Daga permite acertar con resultados de 10 a 20 (11/20); validar esta probabilidad durante las pruebas. La Daga que se encuentra en la sala de celda es el mismo consumible definido en la sección 7, con 5 de daño y +10 a la tirada al apuntar a la cabeza.

Las reglas principales del MVP ya están definidas. Estos valores pueden ajustarse durante las pruebas; el sistema de usuarios y los rankings pueden añadirse en una etapa posterior.

## 13. Propuesta de arquitectura del proyecto

### Enfoque técnico

Para el MVP se propone una aplicación cliente de una sola página, construida con **TypeScript, React, Vite y Tailwind CSS**, más CSS propio para las cartas, las escenas y las animaciones. No hace falta un servidor para validar el loop principal: la partida y sus puntuaciones pueden guardarse localmente en el navegador. El backend de usuarios y clasificaciones se incorporaría después, detrás de una interfaz de persistencia para no acoplar las reglas del juego a un proveedor concreto.

La lógica de juego debe vivir separada de React y de la presentación. El motor recibe el estado actual y una acción del jugador, valida la acción y devuelve el nuevo estado junto con los eventos que la interfaz debe animar. Así se pueden cambiar pantallas y efectos visuales sin duplicar reglas, y más adelante se puede probar el motor sin montar la interfaz.

### Estructura de carpetas propuesta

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
  components/               # botones, barras, tooltips, modal y carta reutilizables
  state/                    # adaptador de estado de interfaz y comandos del juego
  persistence/              # guardado local, carga y migración de versión
  styles/                   # tokens, estilos globales y animaciones CSS
  assets/                   # ilustraciones, iconos, fuentes y audio
```

Los nombres son una guía, no una obligación de crear todos esos archivos desde el primer día. Conviene empezar por los módulos de modelo, motor, contenido, estado y las dos pantallas necesarias para recorrer una partida; las demás carpetas se extraen cuando haya lógica suficiente para justificarlas.

### Límites entre módulos

- **Modelo y motor:** tipos y reglas sin dependencias de navegador, React o CSS. Las acciones incluyen jugar carta, terminar fase, elegir ruta, reclutar, equipar y usar consumible.
- **Contenido:** definiciones declarativas con identificadores estables. El contenido describe valores y efectos; el motor resuelve sus efectos mediante manejadores explícitos, evitando código de reglas disperso en componentes.
- **Generación:** recibe una semilla y produce un mapa y encuentros reproducibles. Guarda la semilla y el recorrido para mostrar la ruta final.
- **Estado de interfaz:** conserva el estado de la partida y el estado temporal de pantalla (modal abierto, carta seleccionada, animación). La selección visual no debe modificar reglas hasta que el jugador confirme una acción válida.
- **Presentación:** representa el estado y envía comandos al motor. No calcula daño, robo, azar, costes ni efectos de hambre o cordura por su cuenta.
- **Persistencia:** serializa una versión explícita del estado de partida y de los resultados. Al cargar, valida y migra datos de versiones anteriores; las definiciones del catálogo se referencian por ID, no copiando componentes visuales al guardado.

### Flujo de una acción de combate

1. La interfaz envía un comando con la carta, el personaje que la juega y el objetivo elegido.
2. El motor comprueba fase, pertenencia de la carta, objetivo, recursos y límites del personaje.
3. Si la acción es válida, el motor actualiza un estado nuevo y produce eventos ordenados, por ejemplo `CardPlayed`, `DamageApplied` y `EnemyDefeated`.
4. La interfaz reproduce las animaciones de esos eventos y presenta el estado resultante. El turno enemigo y sus objetivos se resuelven desde el motor, con la semilla aleatoria de la partida.

Los eventos sirven para coordinar animación y registro; el estado guardado sigue siendo la fuente de verdad. Una animación interrumpida no debe cambiar el resultado mecánico de la acción.

### Estado y guardado

El estado de partida debe incluir dificultad, semilla, capa y sala actual, grafo generado, ruta recorrida, party, mazos y zonas de cartas, inventario, enemigos y sus partes, ronda, progreso del jefe y resultado. El estado de interfaz —por ejemplo, qué tooltip está abierto— no se guarda.

Para el prototipo se propone `localStorage` para resultados y preferencias, y `IndexedDB` para una partida en curso si se decide ofrecer reanudación. Si el MVP no necesita reanudar, se puede comenzar guardando solo resultados en `localStorage`. El guardado debe llevar un número de versión y limitarse a datos serializables; no se guardan funciones ni objetos de la interfaz.

### Orden de implementación recomendado

1. Modelo de datos y motor mínimo: personaje, cartas, robo, costes, daño por partes, turnos y condiciones de victoria/derrota.
2. Una pelea funcional con zombi y guardia, usando una interfaz provisional.
3. Exploración, mapa reproducible, salas y consumo de hambre/cordura entre salas.
4. Inventario, reclutamiento, equipo, eventos y jefe perseguidor.
5. Presentación visual, transiciones, tooltips, animaciones y accesibilidad de teclado.
6. Guardado local de resultados y ajuste de balance; integrar servicio y cuentas solo cuando se inicie esa etapa.

Esta separación permite que el primer hito jugable sea una partida corta completa, aunque las ilustraciones y animaciones finales todavía no estén listas.
