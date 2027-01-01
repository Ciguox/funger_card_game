# 2027-01-01 — Ilustraciones y estilos

## Sin Tailwind CSS

- **Contexto:** la documentación lo daba por incluido, pero nunca se instaló y toda la interfaz usa CSS propio.
- **Decisión:** se retira de la documentación; los estilos siguen siendo CSS propio.
- **Motivo:** añadirlo ahora obligaría a mantener dos sistemas de estilos.
- **Dónde se aplica:** [tecnico/arquitectura.md](../tecnico/arquitectura.md#enfoque-técnico).

## Ilustraciones de enemigos y exploración

- **Decisión:** el juego usa ilustraciones para los enemigos y la exploración, y conserva los emojis donde aún no hay arte.
- **Capas solo en combate:** el bestiario usa una única imagen de cuerpo entero, porque allí ninguna parte se destruye.
- **Formato:** WebP, con las capas a 800 px de alto y la imagen entera a 1200; cubre pantallas de alta densidad y pesa unas cuatro veces menos que en PNG.
- **Dónde se aplica:** [interfaz/combate.md](../interfaz/combate.md#disposición), [interfaz/exploracion.md](../interfaz/exploracion.md#ilustraciones) y [tecnico/arquitectura.md](../tecnico/arquitectura.md#cómo-añadir-una-ilustración).

## Puertas en primera persona

- **Decisión:** las rutas dejan de ser tarjetas y son puertas colocadas en el pasillo con su perspectiva.
- **Motivo:** acercar la exploración a la primera persona con ilustraciones planas, sin un entorno 3D.
- **Dónde se aplica:** [interfaz/exploracion.md](../interfaz/exploracion.md#vista-de-rutas).

## Ilustraciones de respaldo

- **Decisión:** las regiones y las puertas sin arte propio usan una ilustración común, `default`. Sustituye a los degradados y a las tarjetas de ruta, que se retiran.
- **Motivo:** que todas las regiones se jueguen ya en primera persona mientras llega su arte.
- **Dónde se aplica:** [interfaz/exploracion.md](../interfaz/exploracion.md#ilustraciones).

## Enemigos sin ficha en combate

- **Decisión:** los enemigos se presentan como en *Fear & Hunger*: de pie en la sala, sin marco y con la vida oculta salvo al pasar el ratón.
- **Motivo:** dar protagonismo a la ilustración y a la incertidumbre del combate.
- **Dónde se aplica:** [interfaz/combate.md](../interfaz/combate.md#disposición).

## El personaje inicial es el Ladrón

- **Decisión:** el personaje inicial pasa de llamarse «Explorador» a «Ladrón» y usa el retrato `thief.webp`. Su id interno sigue siendo `explorer`.
- **Motivo:** el nombre debe corresponder a su ilustración.
- **Dónde se aplica:** [estado.md](../estado.md#alcance-confirmado-para-el-mvp).

## Interpretaciones de la implementación

Pendientes de confirmar:

- Las imágenes se encuentran por el nombre del archivo, sin registrarlas en el catálogo.
- El fondo oscurecido de Prisiones (`prisons.png`) queda como fondo de página, y la versión nítida (`prisons_clear.png`), como escena de exploración y combate.
- Los enemigos sin arte muestran en combate el emoji del bestiario, para que todas las fichas tengan la misma forma.
- Al pasar el ratón por un enemigo se ve la vida de todas sus partes, no solo la señalada.
- En Prisiones, las celdas usan la puerta de barrotes, y la Despensa y la Armería, la de madera; las Escaleras tienen su dibujo, y las demás salidas, el de respaldo.
- La ilustración de respaldo de las regiones se tiñe con el color de cada una.
- Las zonas de apuntado son tres franjas fijas (24%, 34% y 42% del alto), iguales para todos los enemigos.
- La categoría del enemigo deja de verse en combate; sigue en el bestiario.
