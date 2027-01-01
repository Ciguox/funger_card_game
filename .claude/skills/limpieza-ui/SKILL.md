---
name: limpieza-ui
description: Revisa las pantallas del juego y elimina información repetida, antetítulos, recuentos y ayudas innecesarias. Úsala al pedir limpiar, simplificar o aligerar una pantalla, o para revisar una interfaz recién creada.
argument-hint: "[pantalla; vacío para todas]"
---

# Limpieza de interfaz

Objetivo: cada dato aparece **una sola vez por pantalla**, salvo que repetirlo añada algo o haga falta para decidir. El criterio está en `docs/decisiones/2027-01-01-informacion-repetida.md`; cada pantalla, en `docs/interfaz/`.

Esta skill quita texto y elementos. No cambia reglas del juego ni rediseña la pantalla.

## 1. Inventariar

Lee el componente completo, sus textos en `src/i18n/es.ts` y su documento. Mira también la pantalla en el navegador si puedes: la repetición entre componentes distintos no se ve leyendo uno solo. Incluye ventanas, estados vacíos, finales y móvil.

Anota cada dato visible y dónde sale. Busca:

- **Antetítulos** (`eyebrow`) que repiten o adornan el título.
- **El mismo dato en dos sitios:** cabecera y panel, título y barra de progreso, lista y detalle, las dos caras de una carta.
- **Recuentos de lo que se ve de un vistazo:** «1 en pie», «1 con vida».
- **Totales y sumas** que ya muestra un desglose.
- **Ayudas repetidas** en cada fila u opción, o que describen lo evidente.
- **La misma categoría con varias palabras:** «OBJETO», «1 USO», «CONSUMIBLE».
- **Dos controles para lo mismo**, como «Volver al mapa» junto a «Dejar el altar». La X y Esc no cuentan.
- **Elementos idénticos en una lista** que pueden agruparse con ×N.
- **Frases de relleno** que no informan ni ayudan a decidir.

## 2. Decidir

Para cada repetición, conserva la aparición más cercana a donde se usa el dato.

No quites sin consultarlo:

- lo único que permite prever una consecuencia: coste, desgaste, rondas del jefe;
- lo que un documento de `docs/` pide de forma expresa, si no es una repetición clara;
- lo que se lee en otra situación, como el daño en la esquina de una carta solapada;
- el texto de ambiente, que no es información.

Si se pide limpiar, aplica lo claro y deja lo dudoso para el resumen. Si solo se pide revisar, entrega la lista y no edites.

## 3. Aplicar

1. Quita el elemento y todo lo que quede huérfano: propiedades, textos de `es.ts` y estilos. Comprueba con una búsqueda que nadie más los usa.
2. Conserva la accesibilidad: si desaparece un título visible, deja `aria-label` en su región. Los diálogos necesitan siempre un nombre.
3. Recoloca lo que queda para no dejar huecos ni barras casi vacías.
4. Adapta las pruebas que buscaban un texto retirado. No añadas ni ejecutes pruebas salvo que el usuario lo pida.

## 4. Comprobar

- Ejecuta `npm.cmd run build`. Es una compilación, no una prueba.
- Mira las pantallas cambiadas en escritorio y a 390 px de ancho. Al quitar elementos de una fila o columna flexible, los restantes pueden estirarse.
- Di qué pantallas no has podido ver.

## 5. Documentar y cerrar

- Actualiza el documento de cada pantalla en `docs/interfaz/`, y el de `docs/diseno/` si pedía lo retirado.
- No crees otra decisión por aplicar este criterio; solo si el usuario lo cambia o añade una excepción.
- Resume en una tabla qué se retiró y qué queda por pantalla. Después, lo que dejaste repetido y por qué, y cualquier dato que ya no se vea en ningún sitio.
