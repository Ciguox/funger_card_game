# Mazmorra: salas, rutas y recompensas

La presentación de la exploración está en [../interfaz/exploracion.md](../interfaz/exploracion.md).

## Salas

- La mazmorra se representa como un mapa virtual de salas conectadas; el jugador elige entre las rutas disponibles.
- Tipos de sala:
  - **Pasillo con combate.**
  - **Pasillo sin combate:** puede contener un evento ([Eventos](#eventos)).
  - **Despensa:** sin combate; ofrece comida, bebida y remedios.
  - **Celda con combate.**
  - **Celda sin combate:** ofrece una Daga consumible.
  - **Celda de reclutamiento:** contiene un personaje reclutable ([personajes.md](personajes.md)).
  - **Armería:** ofrece una pieza de equipo, como la Espada larga o el Escudo; o bien tiene un combate, o bien un personaje reclutable.
  - **Escaleras:** sala de transición entre pisos.
- Después de cada combate o evento, el jugador puede saquear la sala o al enemigo. Las recompensas pueden incluir cartas y objetos.
- Entre salas, el jugador puede modificar los mazos y elegir los consumibles que lleva.

## Pisos y capas

La mazmorra se compone de **tres pisos**. Cada piso tiene **cuatro a seis capas**, y cada capa contiene **una a cuatro salas**. Por tanto, una partida puede generar entre 12 y 18 capas, con entre 12 y 72 salas intermedias, además de la entrada y el jefe.

## Regiones

Cada piso pertenece a una **región**, sorteada con la semilla de la partida: Prisiones, Espesura, Cavernas, Minas, Laboratorio o El núcleo. La región decide qué salas pueden aparecer en el piso, qué enemigos hay en sus combates y su fondo. Así cada partida puede recorrer lugares distintos, por ejemplo Prisiones → Minas → El núcleo.

- Cada sala indica en qué regiones puede aparecer, y cada sala de combate define sus enemigos para cada región. Las Escaleras existen en todas.
- Una región solo entra en el sorteo cuando tiene salas y enemigos propios. Por ahora solo Prisiones tiene contenido: las salas y enemigos actuales son de Prisiones, y las otras cinco regiones no aparecen todavía.
- Con varias regiones activas, cada una tiene el mismo peso en el sorteo y puede repetirse en pisos distintos (Provisional).

**Por definir:** las salas, los enemigos y el fondo de Espesura, Cavernas, Minas, Laboratorio y El núcleo; si alguna región solo puede salir en ciertos pisos (por ejemplo, El núcleo en el último), y si se evita repetir región en pisos seguidos.

## Pesos de sala

| Tipo de sala | Probabilidad inicial |
| --- | ---: |
| Pasillo con combate | 25% |
| Pasillo sin combate | 10% |
| Despensa | 15% |
| Celda con combate | 20% |
| Celda con Daga consumible | 10% |
| Celda de reclutamiento | 10% |
| Armería | 10% |
| **Total** | **100%** |

- Los porcentajes se aplican como pesos al generar las salas de los tres pisos y son provisionales. Son los de Prisiones; cada región tendrá su propia selección de salas.
- Para evitar partidas sin combates ni comida, se garantiza al menos una sala de combate y una oportunidad de conseguir comida en toda la mazmorra. Esa garantía puede alterar los porcentajes efectivos.
- Al añadir la Armería se restaron 5 puntos al pasillo sin combate y 5 a la celda con combate, para no reducir la comida.
- En un mapa de prueba se incluirá al menos una sala de cada tipo para verificar todos los casos, aunque no todas las partidas generadas tengan que incluirlos.

**Por definir:** el reparto de la Armería entre sus tres variantes (equipo, combate o personaje reclutable) y si el combate de la Armería da equipo como botín.

## Reglas de conexión

1. Generar tres pisos de cuatro a seis capas, con una a cuatro salas por capa.
2. Conectar la entrada con todas las salas de la primera capa del primer piso. Dentro de un piso, cada sala debe conectar con una o dos salas de la capa siguiente y cada sala destino debe tener al menos una conexión entrante.
3. Entre cada par de pisos, insertar una sala de **Escaleras**: conectar la última capa de un piso con Escaleras y Escaleras con la primera capa del siguiente. Cada sala de la última capa del tercer piso conduce al jefe.
4. Si una capa tiene una sola sala y la siguiente tiene más de dos, esa sala puede conectar con todas las salas destino. Esta excepción mantiene alcanzables todas las salas y conserva la regla de una o dos salidas para los demás casos.
5. Garantizar que todas las salas sean alcanzables desde la entrada y que desde cada sala exista un camino al jefe; no crear callejones sin salida ni conexiones hacia capas anteriores.
6. Evitar salas de reclutamiento consecutivas, también en las conexiones entre pisos. Guardar la semilla y la ruta recorrida para reproducir el mapa y mostrar el camino al terminar la partida.

## Escalado por piso

En el primer piso los combates pueden tener hasta un enemigo; en el segundo, hasta dos; y en el tercero, hasta tres. Cada piso añade un enemigo posible al máximo del piso anterior, sin exceder el límite general de tres enemigos.

## Requisito de reclutamiento por defecto

Un consumible de hambre o cordura que recupere al menos **1 punto** en el primer piso, **2** en el segundo y **3** en el tercero. Puede proceder del inventario general o del mazo de cualquier integrante y se consume al reclutar. Los personajes con requisitos propios ([personajes.md](personajes.md)) sustituyen este requisito por el suyo.

## Despensas

Generan entre una y dos provisiones por número de piso, más una provisión adicional (2–3 en el primero, 3–5 en el segundo y 4–7 en el tercero). Cada provisión es aleatoria entre las comidas, las bebidas y los remedios (Antídoto, Hierba verde y Agua) del catálogo; la selección usa la semilla de la partida.

## Botín enemigo

Cada enemigo derrotado con una pool definida genera una carta aleatoria ponderada en la mano común. El jugador puede asignarla a un integrante vivo para añadirla a su mazo o enviarla al inventario. Si todos los mazos están llenos y el inventario también, se puede dejar la carta atrás. Los contenidos y pesos son provisionales:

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
| Guardia | Escudo | 1 |

## Eventos

En un pasillo sin combate, el resultado es vacío en el 50% de los casos; el otro 50% se divide por igual entre estos eventos:

- **Susurros:** gastar 1 punto de cordura de un personaje para revelar los tipos de sala de la capa siguiente, o ignorar el susurro.
- **Alijo abandonado:** elegir uno de dos consumibles aleatorios, respetando el límite de 99 cartas del inventario.

Los pesos de sala y los eventos son la propuesta inicial para el MVP y se ajustarán según las pruebas.
