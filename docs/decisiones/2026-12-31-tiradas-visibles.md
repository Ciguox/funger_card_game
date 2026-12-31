# 2026-12-31 — Forma de las tiradas visibles

## Dado y moneda sobre quien tira

- **Decisión:** la tirada de 20 caras se muestra como un d20 que gira y las tiradas del 50% como una moneda (cara ☀, cruz ☾). Las dos aparecen sobre quien tira, integrante o enemigo, duran poco (unos 0,6 s de giro, que sigue la velocidad de animación, y 0,6 s con el resultado a la vista) y no se pueden saltar.
- **Motivo:** que el jugador vea por qué un golpe acierta o falla sin frenar el ritmo del combate.
- **Dónde se aplica:** [interfaz/combate.md](../interfaz/combate.md#mano).

## Interpretaciones de la implementación

Pendientes de confirmar:

- Durante la tirada de un integrante la mano queda bloqueada; la carta sale hacia el descarte a la vez que gira la tirada, y su efecto (daño, registro, animación del golpe y contador de la pila) se aplica al terminar. El motor ya ha resuelto la tirada.
- La moneda de un enemigo se lanza con su aviso, y el aviso aparece al caer la moneda y dura lo mismo que antes; la moneda sigue a la vista mientras dura el aviso.
- Con Ceguera y golpe a la cabeza a la vez salen la moneda y el dado juntos; si la moneda falla, no hay dado.
- Atacar a una ilusión no muestra ninguna tirada, porque no se tira ([2026-12-30-ilusiones.md](2026-12-30-ilusiones.md)).
- Las probabilidades distintas del 50% no muestran tirada: quedan «Por definir».
