---
name: ilustracion
description: Prepara encargos o prompts de ilustración para el juego y comprueba e integra las imágenes recibidas (enemigos por capas, regiones, puertas, personajes y salas). Úsala al pedir arte nuevo, revisar una imagen o añadirla al juego.
argument-hint: "[qué ilustrar o ruta de la imagen]"
---

# Ilustración

Los tamaños, nombres, capas y la perspectiva están en «Cómo añadir una ilustración» de `docs/tecnico/arquitectura.md`. Léela siempre: es la única fuente de esos requisitos. Consulta `docs/interfaz/exploracion.md` o `docs/interfaz/combate.md` para saber cómo se verá.

Decide qué se pide: **preparar** un encargo, **revisar** una imagen o **integrarla**.

## Preparar un encargo

1. Busca en `docs/diseno/` la descripción del sujeto y su id en el código.
2. Mira el arte existente del mismo tipo para igualar el estilo. El guardia (`src/assets/images/enemies/prisons/guard.webp`) es tinta blanca sobre negro, con trama de puntos y líneas y sin grises suaves. Esto es una observación, no una regla de diseño: si el usuario quiere otro estilo, manda el suyo.
3. Entrega:
   - **Prompt** listo para copiar, en inglés salvo que se pida otro idioma: sujeto, pose, encuadre, estilo, fondo y proporción.
   - **Qué evitar:** texto, marcos, marcas de agua, partes cortadas y otros elementos del tipo de imagen.
   - **Ficha de entrega:** archivos, carpeta, tamaño, transparencia y capas.
4. No inventes rasgos que contradigan el diseño. Si no hay descripción, ofrece dos o tres opciones breves.
5. No pidas imitar a un artista vivo ni copiar personajes de otros juegos; describe los rasgos del estilo.

Para un enemigo por capas, pide una sola ilustración completa y explica después cómo separarla: generar cada parte por separado no encaja.

## Revisar una imagen

1. Ábrela con Read y mírala.
2. Obtén formato, tamaño y canal alfa con `file <ruta>` en Bash.
3. Comprueba contra `arquitectura.md`:
   - carpeta, nombre e id existente, sin nombres repetidos entre subcarpetas de enemigos;
   - proporción y tamaño; una diferencia de pocos píxeles es aceptable;
   - transparencia donde se exige. «with alpha» solo indica que hay canal: confirma a la vista que el fondo es transparente;
   - en enemigos por capas, el mismo lienzo en todas y los muñones en la del torso;
   - en escenas de región, la perspectiva de `prisons_clear`;
   - restos de recorte, manchas o bordes sueltos.
4. Separa lo que impide usarla de las mejoras opcionales. Di qué no has podido comprobar.

## Integrar

- No sobrescribas una ilustración sin confirmarlo, ni borres las de respaldo (`default`).
- Guarda la versión del juego en `src/assets/images/`. El repositorio no conserva los originales.
- Comprueba si hay un conversor a WebP instalado. Si no lo hay, pide la imagen ya exportada; no instales dependencias por tu cuenta ni cambies la extensión a mano.
- Una puerta nueva se asigna en `ROOM_DOORS` y un personaje con otro nombre en `CHARACTER_FILES`, ambos en `src/components/art.ts`. Lo demás se encuentra por el nombre.
- Actualiza el arte disponible en la fase 5 de `docs/estado.md`.
- Ejecuta `npm.cmd run build` e indica dónde verla en el juego.
