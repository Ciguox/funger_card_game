# Grupo y supervivencia

## Party

- El jugador elige uno de **cuatro personajes iniciales**, cada uno con un mazo de inicio distinto. Para el primer prototipo solo se desarrollará el primer personaje.
- La partida comienza con el personaje elegido y se pueden reclutar más hasta un máximo de **cuatro** integrantes en la party.
- Los aliados se incorporan en las salas de reclutamiento, cumpliendo los requisitos de cada personaje ([personajes.md](personajes.md)). El aliado se une con sus tres barras al máximo.

## Barras

Cada personaje tiene tres barras independientes:

- **Vida:** al llegar a cero, el personaje muere.
- **Hambre:** al llegar a cero, el personaje inflige la mitad de daño, redondeando hacia abajo. Cada carta que debería consumir hambre reduce en 1 su vida máxima en su lugar, y la vida actual se ajusta al nuevo máximo. La penalización empieza en el ataque siguiente al que gasta el último punto de hambre: ese ataque todavía causa su daño completo. Con la barra a cero, el personaje muestra el efecto de estado Hambre.
- **Cordura:** sin cordura, el personaje atraviesa tres estados que empeoran con cada sala: **Desesperación** en la sala en la que llega a cero, **Locura** en la siguiente y **Pánico** en la tercera. Si entra en otra sala sin haber recuperado cordura, huye hacia las profundidades con todo su mazo, equipo incluido, y abandona la party. Recuperar al menos 1 punto de cordura lo devuelve a la normalidad. Las Escaleras cuentan como sala. En cualquiera de los tres estados, sus ataques generan ilusiones durante el combate ([combate.md](combate.md#ilusiones)). El estado se muestra como un efecto de estado ([efectos-de-estado.md](efectos-de-estado.md)), y cada empeoramiento resalta su icono.

Reglas comunes:

- Los efectos de hambre y cordura se aplican a cada personaje por separado.
- Las tres barras empiezan en **15** y tienen un máximo inicial de **15**.
- **Desgaste:** en cada sala, todos los integrantes pierden **1 punto de hambre o 1 de cordura**. Cuál de los dos se decide al azar con la semilla de la partida, al 50% y con una sola tirada para todo el grupo.
- La vida, el hambre y la cordura se recuperan mediante objetos consumibles ([cartas-y-equipo.md](cartas-y-equipo.md#consumibles)).
- Los consumibles no pueden elevar una barra por encima de su máximo actual.

## Inanición

- Si el hambre reduce la vida máxima de un personaje a cero, muere de inanición.
- La vida máxima perdida por inanición no se puede recuperar.
- Si un personaje muere de inanición y queda otro integrante vivo, se convierte en una carta consumible de carne (cecina), que recupera 4 de hambre. Durante un combate aparece directamente en la mano; fuera del combate va al inventario.

## Derrota y final de partida

- Un personaje con cero de vida muere. Durante la exploración, los efectos de estado no pueden matarlo (lo dejan a 1 de vida); el hambre sí. Sale del grupo y sus cartas desaparecen: las de su mazo no pasan al inventario y las que tenía en la mano se retiran. Los demás ocupan su lugar.
- La expedición continúa mientras quede al menos un integrante vivo que no sea un [compañero](hechizos.md#compañeros).
- Si todos los personajes mueren, termina el descenso.
- El jugador puede **abandonar** la expedición en cualquier momento, también en combate. Cuenta como la derrota de todo el grupo, tenga la vida que tenga.
- La victoria consiste en derrotar al jefe perseguidor, ya sea cuando alcanza al grupo o en su sala, al final de la mazmorra ([jefe.md](jefe.md)).
- Si un personaje huye tras el estado de Pánico, abandona la party y se lleva todo su mazo, equipo incluido.
