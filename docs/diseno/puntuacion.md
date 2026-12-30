# Puntuación

- Al terminar una partida, se registra la puntuación tanto si el grupo muere como si derrota al jefe.
- **Fórmula (provisional):**
  1. Sumar la vida, el hambre y la cordura actuales de los personajes que siguen en la party.
  2. Sumar las cartas no usadas que conservan en sus mazos y en el inventario: cada consumible no usado vale 1 punto (por ejemplo, 20 patatas valen 20 puntos) y cada pieza de equipo vale 1 punto (por ejemplo, dos espadas largas valen 2 puntos), sin sumar otra vez las copias de ataque o bloqueo que aporta. El equipo inicial también cuenta.
  3. Añadir **10 puntos por capa superada** y **50 puntos por victoria**.
  4. Multiplicar el total según la dificultad: **×1** en fácil, **×1,5** en medio y **×2** en difícil.
- Los personajes muertos o huidos no aportan sus barras ni sus cartas a la puntuación, pero se registra por separado cuántos murieron y cuántos huyeron.
- También se guardan la profundidad alcanzada y la ruta elegida. Al consultar el resultado, se podrá mostrar la ruta con una animación de una línea avanzando por los nodos recorridos.
- La puntuación se calcula en el motor, no en la interfaz ([../tecnico/backend.md](../tecnico/backend.md)).
