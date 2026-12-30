# 2026-12-30 — Sistema de personajes reclutables

## Alcance: sistema completo, catálogo mínimo

- **Contexto:** [diseno/personajes.md](../diseno/personajes.md) describía fichas con identidad, requisitos, encuentros e intercambios, pero dejaba el catálogo «Por definir». El código solo tenía un aliado genérico, construido a mano en el avance de partida.
- **Decisión:** implementar el sistema basado en datos (fichas, conversación, requisitos, encuentros e intercambios) con una sola ficha: el aliado genérico, con historia y diálogo provisionales.
- **Motivo:** permite añadir personajes sin tocar el motor, sin decidir todavía el catálogo. Se descartó proponer personajes provisionales, porque el catálogo es una decisión de diseño pendiente.
- **Dónde se aplica:** [diseno/personajes.md](../diseno/personajes.md) y [tecnico/arquitectura.md](../tecnico/arquitectura.md#cómo-añadir-un-personaje-reclutable).

## Probabilidad por encuentro

- **Contexto:** el diseño decía que cada encuentro sin reclutar aumenta la probabilidad de que el personaje vuelva a aparecer, sin cuantificarlo.
- **Decisión:** +1 de peso por encuentro anterior sin reclutarlo, como valor provisional.
- **Motivo:** crece de forma lineal y predecible. Se descartó duplicar el peso por encuentro porque sube demasiado rápido.
- **Dónde se aplica:** [diseno/personajes.md](../diseno/personajes.md).

## Intercambios guiados por la conversación

- **Contexto:** faltaba decidir cuándo da o roba un personaje: al encontrarlo, al reclutarlo o al rechazarlo.
- **Decisión:** los intercambios dependen de la conversación. Cada respuesta del diálogo puede llevar sus propios intercambios, además de llevar a otra parte del diálogo, reclutarlo o terminar la conversación.
- **Motivo:** decisión de diseño; da a cada personaje un carácter propio según cómo se le trate.
- **Dónde se aplica:** [diseno/personajes.md](../diseno/personajes.md#conversación).

## Interpretaciones de la implementación

Pendientes de confirmar:

- Terminar la conversación con una respuesta que no recluta cuenta como rechazar su petición, y muestra la frase de rechazo.
- Un personaje no vuelve a aparecer en la partida después de unirse. El aliado genérico es la excepción mientras sea la única ficha, para conservar el comportamiento anterior.
- Al reclutarlo se reinicia su contador de encuentros.
- `steal` roba cartas al azar, con la semilla de la partida, del inventario o del mazo de cualquier integrante.
- Si el inventario está lleno, el regalo se pierde y se avisa.
