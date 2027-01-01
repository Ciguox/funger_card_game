---
name: decision-diseno
description: Ayuda a cerrar una decisión de diseño del juego y la registra en la documentación. Úsala para resolver puntos «Por definir», confirmar interpretaciones pendientes, cambiar una regla o fijar un valor provisional.
argument-hint: "[tema; vacío para ver las pendientes]"
---

# Decisión de diseño

Quien decide es el usuario. Tu papel es aclarar la duda, mostrar consecuencias, recomendar y dejar constancia. Esta skill no cambia código.

## 1. Elegir el tema

Sin tema, lee «Decisiones pendientes» de `docs/estado.md`, busca «Por definir» en `docs/diseno/` y «Pendientes de confirmar» en `docs/decisiones/`. Propón las tres que más bloquean el avance, con una línea de motivo, y deja elegir.

## 2. Entender la situación

- Lee la regla, las decisiones anteriores relacionadas y `docs/diseno/vision.md`.
- Comprueba qué hace hoy el código. Si difiere del diseño y no consta en `docs/estado.md`, señálalo.

## 3. Plantear opciones

Resuelve una duda cada vez. Para cada una:

1. Explica en una o dos frases qué falta por decidir y qué ocurre ahora.
2. Ofrece dos o tres opciones realmente distintas, con un ejemplo de partida, su efecto en el juego y su coste de implementación.
3. Recomienda una y di por qué. No presentes como medido un efecto en el balance que solo estimas.

Espera la respuesta. Un «quizá» o un silencio no es una decisión.

## 4. Registrar

Solo con la decisión confirmada:

1. Actualiza la regla en su único documento de `docs/diseno/` (o `docs/interfaz/` si es de presentación). Quita «Por definir» solo de lo resuelto; un valor que se ajustará en pruebas queda como «Provisional».
2. Crea `docs/decisiones/AAAA-MM-DD-tema.md` con Contexto, Decisión, Motivo y Dónde se aplica, y añádelo al registro de su `README.md`. Si cambia una decisión anterior, enlázala sin reescribirla.
3. En `docs/estado.md`, quita lo resuelto de las pendientes y, si el código aún no lo refleja, añádelo a «Diferencias entre diseño y código».

Confirmar una interpretación ya implementada no necesita un archivo nuevo: quítala de las pendientes y anota la confirmación con su fecha en la decisión original.

## 5. Cerrar

Resume qué se decidió, qué documentos cambiaron y qué queda abierto. Si hay que tocar código, ofrece implementarlo como paso aparte.
