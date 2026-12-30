# 2026-12-30 — Altar, traición y colores de interfaz por región

Desarrolla las formas de retrasar al jefe decididas en [2026-12-30-progresion-regiones.md](2026-12-30-progresion-regiones.md#escalado-con-cinco-pisos).

## Altar

- **Decisión:** un evento reutilizable en el que se sacrifican cartas del inventario o de los mazos: 3 rondas por carta, 6 si es equipo, hasta 3 cartas por altar. Valores provisionales.
- **Motivo:** convertir el retraso del jefe en una decisión con coste (cartas útiles) en lugar de subir los límites.
- **Dónde se aplica:** [diseno/jefe.md](../diseno/jefe.md) y [diseno/mazmorra.md](../diseno/mazmorra.md#secciones-y-eventos-por-región).

## Traición

- **Decisión:** una opción en la conversación con cualquier personaje reclutable: dejarlo atado para el jefe. Retrasa 10 rondas, cuesta 1 de cordura a cada integrante vivo y el personaje no vuelve a aparecer. Valores provisionales.
- **Motivo:** un precio moral (cordura) y de oportunidad (el personaje perdido) a cambio de tiempo.
- **Dónde se aplica:** [diseno/jefe.md](../diseno/jefe.md).

## Colores de interfaz por región

- **Decisión:** además del fondo, los tonos cálidos de la interfaz giran hacia el color de la región, y los colores de la región siguiente se aplican desde sus Escaleras.
- **Motivo:** que el cambio de zona se note más mientras no hay arte, y anticiparlo al bajar.
- **Dónde se aplica:** [diseno/mazmorra.md](../diseno/mazmorra.md#regiones).

## Interpretaciones de la implementación

Pendientes de confirmar:

- El contador del jefe no baja de 0: retrasarlo antes de que haya avanzado no guarda rondas a favor.
- En el Altar se puede sacrificar cualquier carta, aunque deje un mazo vacío, igual que el robo de los diálogos. Las tres cartas se sacrifican de una en una y se puede dejar el altar antes.
- La Traición es una de las tres opciones al encontrar al personaje (Hablar, Traicionar, Abandonar), con cualquier personaje, también el Aliado repetible. También se ofrece durante la conversación, junto a sus respuestas.
- Al reclutar ya no se elige la carta que se entrega: se usa la válida de menor valor, primero del inventario.
- Los colores con significado (hambre, vida, cordura, peligro) no cambian con la región. Los giros de tono son provisionales: el de Cavernas acerca los dorados al azul de la cordura.
- El giro usa la sintaxis de color relativo de CSS (`oklch(from …)`), que necesita un navegador reciente (Chrome 119, Firefox 128, Safari 18).
