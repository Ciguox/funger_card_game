---
name: nuevo-contenido
description: Añade o modifica contenido del juego de principio a fin (enemigos, acciones enemigas, cartas, secciones, eventos, regiones, personajes reclutables o términos de puntuación). Úsala cuando se pida crear, ajustar o implementar cualquiera de ellos.
argument-hint: "[qué añadir, p. ej. «enemigo para las Minas»]"
---

# Nuevo contenido

Las reglas viven en `docs/diseno/` y los pasos técnicos en `docs/tecnico/arquitectura.md`. Léelos cada vez; no trabajes de memoria ni copies sus reglas aquí.

## 1. Reunir la información

Lee `docs/estado.md` y el documento de diseño del contenido:

| Contenido | Diseño | Sección de `arquitectura.md` |
| --- | --- | --- |
| Enemigo o acción | `enemigos.md`, `combate.md`, `efectos-de-estado.md` | «Cómo añadir un enemigo» |
| Jefe o pilares | `jefe.md` | «Cómo añadir un enemigo» |
| Sección o evento | `mazmorra.md` | «Cómo añadir una sección o un evento» |
| Región | `mazmorra.md` | «Cómo añadir una región» |
| Personaje reclutable | `personajes.md` | «Cómo añadir un personaje reclutable» |
| Término de puntuación | `puntuacion.md` | «Cómo añadir un término de puntuación» |
| Carta, equipo o consumible | `cartas-y-equipo.md` | No hay: sigue una entrada parecida de `src/game/content/cards.ts` e `items.ts` y busca dónde se usa su id |

Lee también la definición existente más parecida: es el modelo de estilo y de valores.

## 2. Cerrar la ficha antes de programar

- Si faltan valores o textos, propón una ficha completa con el motivo de cada número, comparándola con contenido del mismo piso, y espera el visto bueno.
- Si el usuario ya dio la ficha completa o pidió que decidas tú, continúa y marca como «Provisional» lo que hayas elegido.
- Si depende de algo «Por definir», pregunta. No lo conviertas en decisión.

## 3. Implementar

- Sigue la sección de `arquitectura.md` paso a paso.
- Reutiliza los efectos existentes. Si hace falta uno nuevo, dilo antes de tocar el motor.
- El motor no debe conocer ningún contenido por su nombre.
- Textos visibles en `src/i18n/es.ts`. Nada de `Math.random()`.
- Respeta el orden de los catálogos y las tiradas: cambiarlos altera las partidas de cada semilla. Si es inevitable, avisa.

## 4. Documentar

- Regla o contenido nuevo: su documento de `docs/diseno/`.
- Avance, diferencias o valores provisionales: `docs/estado.md`.
- Decisión relevante: `docs/decisiones/`, con el formato de su `README.md`.

## 5. Validar y resumir

Ejecuta `npm.cmd run build`, que es una compilación y no una prueba. No añadas ni ejecutes pruebas salvo que se pidan.

Resume los archivos cambiados, la validación, los documentos actualizados, los valores provisionales y cómo verlo en el juego (simulador de combate, o escenario por URL según `docs/tecnico/herramientas.md`). Si falta su ilustración, indica el nombre de archivo esperado.
