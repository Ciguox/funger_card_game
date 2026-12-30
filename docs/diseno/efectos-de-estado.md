# Efectos de estado

Los efectos de estado son condiciones temporales sobre un personaje o un enemigo. Todos se describen con la misma ficha:

| Campo | Descripción |
| --- | --- |
| Acumulable | Si admite varias acumulaciones o solo está activo o inactivo. |
| Regla de acumulación | Qué ocurre al volver a aplicarlo: suma acumulaciones, renueva la duración o se queda con el valor mayor. Puede tener un máximo. |
| Momento de efecto | Cuándo actúa: al inicio de la fase del jugador, al recibir un golpe, al entrar en una sala… |
| Evolución | Cómo cambia con el tiempo: pierde acumulaciones por turno o por sala, empeora o se mantiene hasta que se cure. |
| Remedios | Qué lo reduce o elimina: el paso del tiempo, consumibles concretos, eventos u otros efectos. |
| Persistencia | Si termina con el combate o continúa durante la exploración. |

En la interfaz, cada efecto activo aparece junto al nombre del afectado con un icono y su número de acumulaciones o de turnos o salas restantes. Un tooltip explica qué hace y cómo se cura, y cada cambio muestra un toast sobre la tarjeta.

## Efectos definidos

| Efecto | Afecta a | Acumulación y evolución | Remedio | Persistencia |
| --- | --- | --- | --- | --- |
| Sangrado | Personaje | Acumulable: cada aplicación suma acumulaciones. Al inicio de cada fase del jugador causa tanto daño como acumulaciones tenga y después pierde una. | Vendas | Continúa al terminar el combate |
| Desesperación → Locura → Pánico | Personaje | No acumulable: avanza un estado por sala sin cordura; tras Pánico, el personaje huye ([supervivencia.md](supervivencia.md#barras)). | Recuperar al menos 1 de cordura | Exploración y combate |
| Armadura | Personaje | Acumulable: cada carta de reducción directa suma puntos. Absorbe daño golpe a golpe y pierde tantos puntos como daño absorbe. | — | Caduca al final de la fase enemiga |
| Cargas de bloqueo | Personaje | Acumulable: cada carta de reducción porcentual suma cargas. Cada golpe recibido aplica la reducción y gasta una carga. | — | Caduca al final de la fase enemiga |
| Soborno | Personaje | Reduce en 1 la siguiente mano. | Se gasta al robar | Combate |
| Ira | Guardia | Su siguiente acción es Cólera. | Se gasta al actuar | Combate |

Las reglas de armadura y cargas, y su orden de aplicación, están en [cartas-y-equipo.md](cartas-y-equipo.md#bloqueo).

**Por definir:** cuántas acumulaciones de sangrado aplica Desgarro, cómo evoluciona el sangrado durante la exploración, si las Vendas eliminan todas las acumulaciones o solo algunas, y qué efectos nuevos se añaden al catálogo.
