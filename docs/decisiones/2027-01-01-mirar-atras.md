# 2027-01-01 — Mirar atrás sustituye al contador

- **Contexto:** el avance del jefe se leía siempre al pie de la pantalla («23/50 pasos»), así que mirar atrás no habría aportado nada.
- **Decisión:**
  - Mirar atrás es gratis y es la forma de saber lo cerca que está el jefe. El contador se retira de la exploración, el combate y el Altar.
  - El número queda para la depuración y para los eventos que lo revelen en el futuro.
  - La persecución se expresa en metros, diez veces los pasos anteriores (600, 500 y 400). No cambia el ritmo.
  - El botón avisa desde el 75 % del recorrido.
- **Motivo:** la amenaza se percibe en lugar de contarse, y 50 pasos era una distancia ridícula para una persecución.
- **Interpretaciones sin confirmar:** siguen en metros la distancia inicial de cada dificultad en el título, lo que retrasan el Altar y la Traición y el avance final en el historial.
- **Detalle técnico:** el motor, el simulador y las partidas guardadas siguen contando pasos; `toMeters` los convierte al mostrarlos, así que las partidas guardadas siguen valiendo.
- **Dónde se aplica:** [diseno/jefe.md](../diseno/jefe.md) e [interfaz/exploracion.md](../interfaz/exploracion.md#mirar-atrás).
