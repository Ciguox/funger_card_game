# Visión

> **Título provisional:** por definir  
> **Género:** roguelite deckbuilder  
> **Plataforma:** navegador

## Concepto

Un roguelite de construcción de mazos sobre un grupo de aventureros que desciende por una mazmorra. En el camino, el jugador combate monstruos, atraviesa eventos y encuentra objetos y cartas. La supervivencia depende tanto de ganar los combates como de administrar la vida, el hambre y la cordura de cada integrante.

El grupo intenta huir de la mazmorra, pero algo grande y poderoso lo persigue y lo obliga a adentrarse cada vez más. La partida se gana al derrotar a ese jefe perseguidor ([jefe.md](jefe.md)), ya sea cuando irrumpe en un combate o en su sala, al final de la mazmorra.

## Referentes

- **Slay the Spire:** construcción de mazos y progresión roguelite.
- **Fear & Hunger:** supervivencia, vulnerabilidad y enemigos con partes del cuerpo.
- **Darkest Dungeon:** descenso a una mazmorra y presión sobre los recursos del grupo.

Estos referentes sirven como inspiración; el juego tendrá reglas e identidad propias.

## Pilares de diseño

1. **Supervivencia del grupo:** cada personaje tiene necesidades y puede morir; la expedición continúa mientras quede alguien con vida.
2. **Combate táctico con cartas:** elegir qué recursos gastar y qué partes del enemigo atacar.
3. **Riesgo y recompensa:** cada sala puede ofrecer un combate, un evento o recursos para continuar el descenso.
4. **Decisiones de ruta:** después de superar una sala, elegir por dónde avanzar.

## Loop de juego

1. El jugador desciende hasta una sala.
2. La sala presenta un combate, un evento o una oportunidad de obtener objetos.
3. Si hay combate, el jugador utiliza cartas y administra los recursos de sus personajes.
4. Al superar el encuentro o evento, puede saquear la sala o al enemigo y obtener recompensas, como cartas.
5. El jugador elige una ruta disponible y continúa el descenso.
6. La partida termina cuando el grupo derrota al jefe perseguidor o todos sus integrantes mueren.

## Plataforma e idiomas

- El juego se desarrolla para navegador.
- El MVP se publica solo en español; la estructura de traducciones ya permite añadir más. El inglés se añadirá después del MVP.
- La versión final contará con sistema de usuarios, tabla de clasificación (*leaderboard*) y rankings. Su alcance y requisitos están en [../tecnico/backend.md](../tecnico/backend.md).
