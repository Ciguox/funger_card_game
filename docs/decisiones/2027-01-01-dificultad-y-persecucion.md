# 2027-01-01 — Dificultad, desgaste y persecución

- **Contexto:** el simulador de balance mostró que las tres dificultades daban la misma partida: duraba unas 9 rondas de combate y los límites del jefe (120, 60 y 40) casi nunca se alcanzaban.
- **Decisión:**
  - La dificultad multiplica la vida de los enemigos: ×0,8 en fácil, ×1 en medio y ×1,2 en difícil, redondeando hacia arriba.
  - El hambre y la cordura bajan 1 en cada sala, no cada dos.
  - El jefe avanza también con cada sala y con cada opción elegida en un evento, salvo marcharse. El contador pasa a medirse en pasos.
  - Los límites pasan a 60, 50 y 40 pasos (Provisional), a partir de los 52 que cuesta de media llegar a la sala del jefe.
- **Motivo:** que la persecución se note en toda la partida, no solo en los combates, y que la dificultad no dependa solo de ella.
- **Interpretaciones sin confirmar:** la vida multiplicada incluye al Coloso y sus pilares; las Escaleras cuentan como sala; las cartas de un mismo altar cuentan como una sola opción; el Altar y la Traición suman su paso antes de retrasar al jefe; una respuesta que solo termina la conversación equivale a marcharse, y si el límite se alcanza explorando, el jefe espera al siguiente combate ([sustituida](2027-01-02-jefe-alcanza-al-grupo.md)).
- **Ajuste del mismo día:** con el desgaste doble el bot ganaba menos del 3%, sobre todo por la cordura. Las tres barras suben de 10 a 15 y cada sala quita hambre **o** cordura, al azar con la semilla, en lugar de las dos. Interpretación sin confirmar: una sola tirada para todo el grupo, no una por integrante.
- **Dónde se aplica:** [diseno/jefe.md](../diseno/jefe.md), [diseno/combate.md](../diseno/combate.md#enemigos) y [diseno/supervivencia.md](../diseno/supervivencia.md#barras). Las mediciones están en [estado.md](../estado.md#mediciones-de-balance).
