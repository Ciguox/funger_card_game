# 2027-01-02 — Familias de armas y estados por parte

## Estados en la parte golpeada

- **Contexto:** los estados de las armas actuaban siempre sobre el torso, pero en casi todos los enemigos es más corto romper las piernas y rematar la cabeza. Apenas ayudaban.
- **Decisión:** cada estado actúa sobre la parte atacada.
- **Dónde se aplica:** [diseno/efectos-de-estado.md](../diseno/efectos-de-estado.md#en-los-enemigos). Cambia [Armas, cofres y copias](2027-01-02-armas-y-cofres.md).

## Gangrena progresiva

- **Contexto:** quitaba 3 de vida máxima de una vez. Si la parte ya había perdido 3 de vida, no hacía nada.
- **Decisión:** quita 1 de vida actual y 1 de vida máxima por ronda, a integrantes y enemigos, y el máximo perdido se ve como un tramo morado que crece sobre la barra de vida.
- **Motivo:** si solo bajara el máximo, no se notaría en una parte ya herida.
- **Dónde se aplica:** [diseno/efectos-de-estado.md](../diseno/efectos-de-estado.md) e [interfaz/combate.md](../interfaz/combate.md). Cambia [Ajustes del sangrado y nuevos efectos de estado](2026-12-30-efectos-de-estado.md).

## Familias

- **Contexto:** las armas vienen de un juego de rol donde Fuerza y Destreza las diferenciaban. Sin atributos, unas superaban a otras en todo.
- **Decisión:** tres familias. Las espadas causan sangrado, salvo la Espada corta; las mazas pueden dejar Confuso, y las de precisión (arcos, lanzas y dagas) suman 5 a la tirada de la cabeza.
- **Dónde se aplica:** [diseno/cartas-y-equipo.md](../diseno/cartas-y-equipo.md#familias).

## Ajustes sueltos

- **Decisión:** la Espada cruda cuesta 1 de hambre, las Tijeras de hueso hacen 16 de daño, la Lanza Sergal sube de 8 a 12 y la Espada del Este hace 6 o 12 según una moneda.
- **Motivo:** la Espada cruda costaba el doble sin razón; las Tijeras rendían como la Espada larga por el doble de hambre; la Sergal era floja para el final de la mazmorra, y la moneda recupera la sensación de crítico del juego de rol.
- **Dónde se aplica:** [diseno/cartas-y-equipo.md](../diseno/cartas-y-equipo.md#armas).

## Manos, aplazado

La diferencia entre armas de una y dos manos se revisará más adelante ([estado.md](../estado.md#decisiones-pendientes)).

## Interpretaciones de la implementación

Interpretaciones confirmadas después (2027-01-02):

- La Gangrena puede matar en combate, como el veneno.
- Confuso sigue afectando al enemigo entero, porque le quita su acción.
- Una parte destruida por el golpe no sufre estados.
- La Daga baja de +10 a +5, como el resto de su familia.
- Las armas que no son claramente de una familia: Hoz, Tijeras, Dientes de tiburón, Cuchillo de carnicero, Pecado Azul y Miasma son espadas; Hacha y Brazo esquelético, mazas.
- El Lucero del Alba cambia su sangrado por la confusión.
- La probabilidad del Brazo esquelético es baja (10%) porque puede jugarse varias veces por fase.
