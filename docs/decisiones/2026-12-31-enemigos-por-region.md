# 2026-12-31 — Enemigos por región

## Fichas y encuentros

- **Decisión:** 23 enemigos nuevos repartidos por región, con fichas y pesos provisionales. Sustituyen a los zombis y guardias provisionales de los combates de cada región; en Prisiones se suman al zombi y al guardia.
- **Motivo:** dar identidad a cada región y ampliar el bestiario.
- **Dónde se aplica:** [diseno/enemigos.md](../diseno/enemigos.md).

## Mecánicas propias

- **Decisión:** cinco comportamientos nuevos de los enemigos: ataques que quitan cordura o hambre al objetivo, curar, Grito de mando, invocar y el estado Oculto. Las demás acciones usan los efectos que ya existían.
- **Dónde se aplica:** [diseno/enemigos.md](../diseno/enemigos.md#mecánicas-propias) y [diseno/efectos-de-estado.md](../diseno/efectos-de-estado.md).

## Interpretaciones de la implementación

Pendientes de confirmar:

- Cada combate sigue eligiendo un solo tipo de enemigo y lo repite (por ejemplo, tres Madres Murciélago en el tercer piso).
- Un aliado puesto en Ira por el Grito de mando antes de actuar usa la acción de Ira en esa misma fase; si ya había actuado, la usa en la siguiente.
- La moneda del Oculto sale sobre el integrante que ataca, como la de la Ceguera; si hay Ceguera, se lanzan las dos.
- Un enemigo oculto se delata con cualquier acción que apunte a un integrante, aunque no haga daño (Susurro); las demás acciones y la confusión no lo delatan.
- El Murciélago invocado actúa desde la fase enemiga siguiente. Los enemigos derrotados siguen en el campo, de modo que con invocaciones puede haber más de tres paneles de enemigo.
- La curación se mide por la vida que falta: la Plegaria elige al enemigo al que más le falta, y cura la parte a la que más le falta.
- Los ataques sin daño (Mirada pétrea, Mirada nocturna, Susurro, Signo amarillo, Pulso psíquico, Chillido) no gastan cargas de bloqueo ni armadura.
