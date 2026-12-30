# 2026-12-30 — Ilusiones

## Las ilusiones viven en el estado del combate

- **Contexto:** las ilusiones se mezclan con los enemigos reales. Si la interfaz decidiera dónde va cada una, la misma partida podría dar resultados distintos y no se podría verificar.
- **Decisión:** el motor coloca las ilusiones con la semilla del combate y las guarda en el estado. La interfaz solo las muestra mientras está seleccionado un ataque del personaje sin cordura.
- **Motivo:** es la única opción reproducible con la semilla. La descartada, que la interfaz eligiera la posición al seleccionar la carta, usaría un azar fuera de la semilla, como `Math.random()`.
- **Dónde se aplica:** [diseno/combate.md](../diseno/combate.md#ilusiones).

## Se puede apuntar a cualquier parte

- **Contexto:** faltaba decidir si una ilusión tiene partes atacables.
- **Decisión:** sí. Una ilusión es una copia exacta del enemigo y se puede apuntar a cualquiera de sus partes.
- **Dónde se aplica:** [diseno/combate.md](../diseno/combate.md#ilusiones).

## Las ilusiones restantes no se mueven

- **Contexto:** al desaparecer una ilusión, las demás podían volver a mezclarse o quedarse donde estaban.
- **Decisión:** se quedan donde están, de modo que el mismo personaje tiene más probabilidades de acertar.
- **Dónde se aplica:** [diseno/combate.md](../diseno/combate.md#ilusiones).

## Interpretaciones de la implementación

Pendientes de confirmar:

- La colocación se renueva al empezar cada fase del jugador, con todas las copias de nuevo. Dentro de la fase, ocultar y volver a mostrar las ilusiones no las cambia de sitio ni devuelve las que ya desaparecieron.
- Atacar a una ilusión no lanza ninguna tirada (ni la de Ceguera ni la de la cabeza): falla siempre.
- Las copias de un enemigo derrotado desaparecen; los enemigos derrotados reales se siguen mostrando en su posición.
- Recuperar cordura durante el combate hace desaparecer las ilusiones de inmediato.
