# Mazmorra: salas, rutas y recompensas

La presentación de la exploración está en [../interfaz/exploracion.md](../interfaz/exploracion.md).

## Salas: sección y evento

- La mazmorra se representa como un mapa virtual de salas conectadas; el jugador elige entre las rutas disponibles.
- Cada sala tiene una **sección** (el lugar: Pasillo, Celda, Claro…) y un **evento** (lo que ocurre dentro: un combate, comida, un objeto, un personaje reclutable, susurros o nada). Ambos se sortean con la semilla al generar el mapa y quedan guardados en la sala.
- La ruta muestra siempre la sección; el evento se ve al revelar la sala (al visitarla o con los Susurros).
- Cada región tiene sus propias secciones. Una misma palabra puede repetirse en regiones distintas con eventos distintos: el Pasillo de Prisiones no es el de las Cavernas.
- Los eventos se reutilizan entre secciones y regiones. Cada uno aplica uno de estos efectos:
  - **Combate:** enemigos del evento; al vencer, puede dejar otro evento en la sala para atenderlo, como una pieza de equipo garantizada o un personaje que se une.
  - **Comida:** provisiones aleatorias de una lista, con la cantidad de las [Despensas](#despensas) más un extra opcional.
  - **Objeto:** un objeto al azar de una lista, que se puede coger o dejar. Solo los [círculos rituales](#círculos-rituales) dan a elegir.
  - **Reclutamiento:** uno de los personajes del evento ([personajes.md](personajes.md)).
  - **Susurros:** gastar 1 punto de cordura de un personaje para revelar la capa siguiente, o ignorarlos.
  - **Altar:** sacrificar cartas para retrasar al jefe ([jefe.md](jefe.md)).
  - **Nada.**
- **Escaleras:** sala de transición entre pisos, en todas las regiones.
- Después de cada combate o evento, el jugador puede saquear la sala o al enemigo. Las recompensas pueden incluir cartas y objetos.
- Entre salas, el jugador puede modificar los mazos y elegir los consumibles que lleva.

## Pisos y capas

La mazmorra se compone de **cinco pisos**. Cada piso tiene **cuatro a seis capas**, y cada capa contiene **una a cuatro salas**. Por tanto, una partida puede generar entre 20 y 30 capas, con entre 20 y 120 salas intermedias, además de la entrada y el jefe. La duración da tiempo a que el desgaste de hambre y cordura obligue a pensar estrategias.

## Regiones

Cada piso pertenece a una **región**, que decide qué secciones pueden aparecer en él (y con ellas qué eventos y enemigos) y su fondo. Las regiones siguen esta progresión:

| Piso | Región |
| ---: | --- |
| 1 | Prisiones |
| 2 | Cavernas o Espesura |
| 3 | Minas o Espesura |
| 4 | Laboratorio |
| 5 | El núcleo |

- Donde hay dos opciones, se sortea una con la misma probabilidad y la semilla de la partida. La Espesura puede salir en los pisos 2 y 3 de la misma partida.
- Cada sección indica en qué regiones puede aparecer. Las Escaleras existen en todas.
- Cada región cambia el color del fondo, salvo que tenga ilustración ([../interfaz/exploracion.md](../interfaz/exploracion.md#ilustraciones)), y lleva los tonos cálidos de la interfaz (dorados, bordes y paneles) hacia su color: Prisiones conserva el ámbar de antorcha; Cavernas, azul pizarra; Espesura, verde musgo; Minas, cobre; Laboratorio, verde químico, y El núcleo, carmesí. Los colores de hambre, vida, cordura y peligro no cambian. Los colores de la región siguiente se aplican ya en las Escaleras que bajan a ella (Provisional).

Los enemigos de cada región y los de cada combate están en [enemigos.md](enemigos.md).

## Secciones y eventos por región

Los pesos son provisionales: el de la sección decide cuánto sale en el piso, y los de sus eventos, qué hay dentro. Los pesos de Prisiones reproducen el reparto de salas anterior, más el Altar, el Cofre, el Círculo ritual, el Tomo olvidado y la Muñeca extraña.

### Prisiones (activa)

| Sección | Peso | Eventos |
| --- | ---: | --- |
| Pasillo | 35 | Zombis (combate) 50 · Nada 10 · Susurros 5 · Alijo abandonado 5 · Altar 5 · Cofre 15 · Círculo ritual 10 · Tomo olvidado 10 |
| Celda | 40 | Guardias (combate) 20 · Daga 10 · Prisionero (reclutamiento) 10 · [Muñeca extraña](cartas-y-equipo.md#accesorios-y-almas) 5 |
| Despensa | 15 | Provisiones |
| Armería | 10 | Equipo 50 · Guardias 30 · Alguien escondido (reclutamiento) 20 |

- **Alijo abandonado:** un consumible aleatorio (comida, bebida, Vendas, Daga, Antídoto o Hierba verde), respetando el límite de 99 cartas del inventario.
- **Armería:** el Equipo es una pieza al azar: Espada larga, Escudo de madera, Túnica de tela, Tapetes de tela, Casco de cuero o Armadura de cuero. Al vencer a los Guardias de la Armería, además del botín normal, queda en la sala una pieza garantizada, de la misma lista. Cada pieza llega con todas sus copias ([cartas-y-equipo.md](cartas-y-equipo.md#equipamiento)).

### Resto de regiones

| Región | Sección | Peso | Eventos |
| --- | --- | ---: | --- |
| Espesura | Claro | 60 | Arbustos comestibles (comida) 30 · Lago natural (agua y comida) 30 · Cazador atrapado (reclutamiento) 15 · Bestias (combate) 10 |
| Espesura | Sendero | 40 | Nada 45 · Bestias 45 · Hierba verde 10 · Altar 5 · Cofre 15 · Círculo ritual 10 · Tomo olvidado 10 |
| Cavernas | Gruta | 35 | Urnas sospechosas (comida, como las despensas) 40 · Susurros 30 · Alijo 30 · Altar 10 · Cofre 15 · Círculo ritual 10 · Tomo olvidado 10 |
| Cavernas | Pasillo | 45 | Criaturas (combate) 80 · Nada 20 |
| Cavernas | Cavidad | 20 | Habitante (reclutamiento) 70 · Criaturas 30 |
| Minas | Galería | 60 | Monstruos (combate) 60 · Susurros 20 · Alijo 20 · Altar 10 · Cofre 15 · Pecado Azul 10 · Gran círculo ritual 10 · Tomo olvidado 10 · Piedra de alma 10 |
| Minas | Cuartos | 40 | Raciones (comida) 50 · Caballero acorralado 25 · Monstruos 25 |
| Laboratorio | Salas | 55 | Suministros (remedios) 35 · Alijo 25 · Experimentos (combate) 25 · Doctor (reclutamiento) 15 · Altar 10 · Cofre 15 · Gran círculo ritual 10 · Tomo olvidado 10 · Piedra de alma 10 |
| Laboratorio | Pasillos | 45 | Experimentos 75 · Susurros 25 |
| El núcleo | Cámara | 45 | Ofrendas (comida) 35 · Susurros 20 · Héroe (reclutamiento) 15 · Alijo 15 · Guardianes (combate) 15 · Altar 10 · Cofre 15 · Miasma 10 · Gran círculo ritual 10 · Tomo olvidado 10 · Piedra de alma 10 |
| El núcleo | Descenso | 55 | Guardianes 70 · Susurros 15 · Alijo 15 |

- **Pecado Azul** y **Miasma:** el arma de ese nombre, sin coste (Provisional).
- **Caballero acorralado:** un combate contra monstruos; si se gana, el Caballero se une sin pedir nada.
- **El Héroe** es un personaje no jugable: no estará entre los personajes iniciales.

**Por definir:** el personaje de la Cavidad (provisionalmente, el Aliado); la historia, el diálogo, el mazo y los requisitos del Cazador, el Caballero, el Doctor y el Héroe (ahora, fichas provisionales); y los pesos.

### Cofres

El **Cofre** aparece en todas las regiones. Contiene un [arma](cartas-y-equipo.md#armas), que llega con todas sus copias, o un [accesorio](cartas-y-equipo.md#accesorios-y-almas), al azar y con la misma probabilidad cada uno. El del Laboratorio puede contener además el Espadón (Claymore). Pesos provisionales.

### Piedra de alma

Una de las [almas](cartas-y-equipo.md#almas) al azar, sin coste. Solo en las Minas, el Laboratorio y El núcleo. Peso provisional.

### Tomo olvidado

Quien lo lee recuerda memorias que no son suyas. Enseña una [habilidad](habilidades.md) al azar, que se ve antes de leerlo. Se elige quién la aprende: **pierde 1 de cordura** y recibe todas sus copias en su mazo; las que no quepan llegan [desactivadas](cartas-y-equipo.md#inventario-y-equipamiento), y ya no se las puede quitar. Si ya la sabía, van al inventario. Hace falta tener cordura. También se puede salir sin leerlo. Aparece en todas las regiones, con el mismo peso que los círculos rituales. Coste y pesos provisionales.

### Círculos rituales

Ofrecen dos [hechizos](hechizos.md) distintos al azar. Un integrante que tenga al menos **3 de cordura** los paga y el grupo se lleva uno, con todas sus copias. También se puede salir sin elegir. Coste y pesos provisionales.

| Evento | Regiones | Hechizos |
| --- | --- | --- |
| Círculo ritual | Prisiones, Cavernas y Espesura | Saeta de Fuego, Orbe oscuro, Nigromancia, Feromonas, Susurros amorosos y Llamar al enjambre |
| Gran círculo ritual | Minas, Laboratorio y El núcleo | Los anteriores, Infligir heridas, Invocar elemental, Susurros curativos, Llamar a los cuervos y Llamar a la plaga |

### Garantías

- Para evitar partidas sin combates ni comida, se garantiza al menos un evento de combate y uno de comida en toda la mazmorra, en una sala cuya región tenga ese evento (el Laboratorio no tiene comida). Esa garantía puede alterar los porcentajes efectivos.
- En un mapa de prueba se incluirá al menos una sala de cada tipo para verificar todos los casos, aunque no todas las partidas generadas tengan que incluirlos.

## Reglas de conexión

1. Generar cinco pisos de cuatro a seis capas, con una a cuatro salas por capa.
2. Conectar la entrada con todas las salas de la primera capa del primer piso. Dentro de un piso, cada sala debe conectar con una o dos salas de la capa siguiente y cada sala destino debe tener al menos una conexión entrante.
3. Entre cada par de pisos, insertar una sala de **Escaleras**: conectar la última capa de un piso con Escaleras y Escaleras con la primera capa del siguiente. Cada sala de la última capa del último piso conduce al jefe.
4. Si una capa tiene una sola sala y la siguiente tiene más de dos, esa sala puede conectar con todas las salas destino. Esta excepción mantiene alcanzables todas las salas y conserva la regla de una o dos salidas para los demás casos.
5. Garantizar que todas las salas sean alcanzables desde la entrada y que desde cada sala exista un camino al jefe; no crear callejones sin salida ni conexiones hacia capas anteriores.
6. Evitar eventos de reclutamiento en salas consecutivas, también en las conexiones entre pisos. Guardar la semilla y la ruta recorrida para reproducir el mapa y mostrar el camino al terminar la partida.

## Escalado por piso

En el primer piso los combates pueden tener hasta un enemigo; en el segundo, hasta dos; y en el tercero, hasta tres. Cada piso añade un enemigo posible al máximo del piso anterior, sin exceder el límite general de tres enemigos, así que el cuarto y el quinto piso siguen en tres.

## Requisito de reclutamiento por defecto

Un consumible de hambre o cordura que recupere al menos **1 punto** en el primer piso, **2** en el segundo y **3** en el tercero. Puede proceder del inventario general o del mazo de cualquier integrante y se consume al reclutar. Los personajes con requisitos propios ([personajes.md](personajes.md)) sustituyen este requisito por el suyo.

## Despensas

Los eventos de comida generan entre una y dos provisiones por número de piso, más las extra de cada evento. A partir del tercer piso la cantidad deja de crecer, como los enemigos y el requisito de reclutamiento. La Despensa de Prisiones tiene una extra (2–3 en el primero, 3–5 en el segundo y 4–7 desde el tercero) y cada provisión es aleatoria entre las comidas, las bebidas y los remedios (Antídoto y Hierba verde) del catálogo; los demás eventos de comida usan su propia lista. La selección usa la semilla de la partida.

## Botín enemigo

Cada enemigo derrotado con una pool definida genera una carta aleatoria ponderada en la mano común; si es equipo, con todas sus copias. El jugador puede asignarla a un integrante vivo para añadirla a su mazo o enviarla al inventario. Si todos los mazos están llenos y el inventario también, se puede dejar la carta atrás. Los contenidos y pesos son provisionales:

| Enemigo | Carta | Peso |
| --- | --- | ---: |
| Zombi | Carne (cecina) | 4 |
| Zombi | Patata | 3 |
| Zombi | Cerveza | 2 |
| Zombi | Vendas | 1 |
| Guardia | Vendas | 3 |
| Guardia | Vino | 2 |
| Guardia | Guiso | 2 |
| Guardia | Daga | 1 |
| Guardia | Espada larga | 1 |
| Guardia | Escudo de madera | 1 |
| Guardia | Casco de cuero | 1 |

Los pesos de secciones y eventos son la propuesta inicial para el MVP y se ajustarán según las pruebas.
