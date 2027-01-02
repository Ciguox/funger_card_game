# Puntuación

- Al terminar una partida, se registra la puntuación tanto si el grupo muere como si derrota al jefe o abandona. Abandonar puntúa como una derrota: todos los integrantes cuentan como muertos.
- **Fórmula (provisional):** una suma de términos, cada uno una cantidad por sus puntos, multiplicada por la dificultad. Se pueden añadir términos nuevos sin cambiar los demás. Los actuales son:
  1. Sumar la vida, el hambre y la cordura actuales de los personajes que siguen en la party.
  2. Sumar las cartas no usadas que conservan en sus mazos y en el inventario: cada consumible no usado vale 1 punto (por ejemplo, 20 patatas valen 20 puntos) y cada pieza de equipo vale 1 punto, con todas sus copias. El equipo inicial también cuenta. En un mazo, todas las copias de una misma pieza cuentan como una; en el inventario, cada juego de copias cuenta como una, aunque esté incompleto (por ejemplo, con un máximo de 4 copias, de 1 a 4 Escudos valen 1 punto y de 5 a 8, 2 puntos).
  3. Añadir **10 puntos por capa superada** (una capa con alguna sala completada; las Escaleras no cuentan) y **50 puntos por victoria**.
  4. Multiplicar el total según la dificultad: **×1** en fácil, **×1,5** en medio y **×2** en difícil.
- Los personajes muertos o huidos no aportan sus barras ni sus cartas a la puntuación, pero se registra por separado cuántos murieron y cuántos huyeron.
- También se guardan la profundidad alcanzada, la ruta elegida y cómo terminó la partida: muerte en combate (y contra qué enemigos), inanición, huida por falta de cordura o abandono. Se consultan en el [historial](../interfaz/historial.md).
- La puntuación se calcula en el motor, no en la interfaz ([../tecnico/backend.md](../tecnico/backend.md)).
- La pantalla final la muestra como una operación: cada término con lo que ha sumado (por ejemplo, «Capas superadas 17 × 10 = 170»), el subtotal, el multiplicador de la dificultad y el total, junto a los muertos, los huidos y la profundidad. La mano de consumibles no aparece en esa pantalla.
- **Volver al menú principal** vuelve a la pantalla de título tras una animación en la que la pantalla se hunde y se funde a negro. La pantalla de título aparece siempre desde negro, también al abrir el juego.
