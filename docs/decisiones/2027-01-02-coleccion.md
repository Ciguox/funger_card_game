# 2027-01-02 — Colección

- **Contexto:** con 18 armas nuevas no había dónde consultar las cartas fuera de la partida; el título solo ofrecía el [bestiario](2026-12-30-bestiario-simulador.md).
- **Decisión:** el botón «Bestiario» del título pasa a ser «Colección», un modal con dos pestañas: las cartas obtenidas y el bestiario.
- **Decisión:** en el bestiario, encontrar a un enemigo descubre su nombre y su ilustración, y derrotarlo, el resto. Cambia la regla de la [decisión original](2026-12-30-bestiario-simulador.md), que lo descubría todo al derrotarlo.
- **Decisión:** el simulador solo permite añadir cartas descubiertas, como ya hacía con los enemigos.
- **Motivo:** reunir en un sitio lo que se descubre entre partidas.
- **Dónde se aplica:** [interfaz/bestiario-simulador.md](../interfaz/bestiario-simulador.md#colección).

## Interpretaciones de la implementación

Pendientes de confirmar:

- Una carta se descubre al tenerla, no al verla ofrecida. Las iniciales y las de los personajes reclutados también cuentan.
- Las cartas sin descubrir aparecen tapadas, para saber cuántas faltan.
- El recuento del bestiario incluye los enemigos encontrados, aunque no se hayan derrotado.
- El simulador solo ofrece enemigos derrotados, porque el combate enseña la vida de sus partes y sus acciones.
- Como en el bestiario, cuenta también lo conseguido con las herramientas del modo desarrollador.
- En el simulador, los integrantes conservan su mazo inicial aunque incluya cartas sin descubrir.
