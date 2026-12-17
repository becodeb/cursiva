# 30 — Segunda parte: los carteles borrados

Escrito el 2026-12-17 (tarea T1 de `odd/tasks/tramo-1-carteles.md`).

## La historia

La primera parte termina cuando vuelven todos los animales. En la segunda, la
lluvia borró los carteles de las casas y el niño escribe el nombre de cada
animal en su cartel, con las letras que va aprendiendo. Cada tramo nuevo suma
letras y, al final, un cartel más.

## Cómo se juega

- La segunda parte empieza sola cuando está archivada la primera
  (`partTwoStarted`, `zoo/journey.ts`). En el mapa, Pulpito cuenta la historia
  y el foco señala la primera parada.
- Los carteles son paradas del recorrido, filas `chapter: true` de
  `ADVENTURES` agregadas después de `monkey-puente`: `signs-llama` (montañas) y
  `signs-mono` (entrada). Un capítulo termina en el mapa.
- El nivel del cartel es una palabra del cuaderno (`cartel-llama`, `cartel-mono`)
  escrita sobre un tablero de madera en vez de la hoja: guía de puntitos, demo,
  ayuda tras dos intentos y "Seguir" tras cuatro, igual que cualquier palabra.
  Se activa con `notebook.surface: 'sign'` (`levels/types.ts`); el tablero se
  dibuja en código (`screen/NotebookPaper.tsx`), sin `url(#)`.
- La tinta del niño se guarda con la clave de la palabra
  (`keepWriting`, `zoo/notebookWriting.ts`) y es lo que el mapa muestra.

## En el mapa

`screen/MapSigns.tsx` dibuja un cartelito junto a cada animal que ya tiene uno
(`zoo/signs.ts`, `SIGN_SPOTS`):

- **Borrado**: tablero en blanco con manchas y rayas de lluvia.
- **Escrito**: el nivel está archivado y hay tinta guardada; se ve la letra del
  propio niño, escalada al tablero. Al volver al mapa el animal da un saltito de
  alegría (`MapLife.arrive`, una vez por sesión; sin saltito si el niño pidió
  movimiento reducido).

Los carteles no capturan toques (`pointerEvents="none"`).

## Final

Cuando todo lo escrito está archivado, el final del mapa (estrella y ráfaga) dice
"¡Ya escribiste los carteles! Pronto encontramos más letras."
(`FINALE_LINE`, `screen/ZooMap.tsx`). Cada tramo que agregue paradas lo
mantiene: el final llega recién después del último cartel.

## Agregar el cartel de otro animal

1. **Palabra**: una fila en `SIGNS` (`levels/notebookLevels.ts`) con `id`
   (`cartel-<animal>`, nunca se renombra), la palabra, la imagen del animal y la
   consigna (menos de 80 caracteres). Solo letras ya enseñadas; el test lo
   verifica.
2. **Parada**: una entrada en `SIGN_LEVEL_IDS`, una fila `chapter: true` en
   `ADVENTURES` (id nuevo en `AdventureId`, sector del animal, `intro`,
   `closing`), el id en `JOURNEY` (`zoo/journey.ts`), en el `adventureIds` del
   sector (`zoo/sectors.ts`) y el fondo en `zoo/backdrops.ts`.
3. **Posición**: una fila en `SIGN_SPOTS` (`zoo/signs.ts`) con la caja del
   tablero en unidades del escenario (1000x600): dentro del sector, delante de
   los pies del animal y sin tocar la caja de ningún otro. `signs.test.ts` falla
   si se pisa con un animal o se sale del sector. Cuando el animal ya está en
   otro lugar del mapa, el cartel va a su lado; ningún animal se mueve.
4. Actualizar los tests que fijan el recorrido (`journey.test.ts`,
   `sectors.test.ts`, `adventures.test.ts`).

Pendiente para el tramo 1: el cartel del pato. Un lugar que cumple las
reglas: debajo del pato, `{ x: 688, y: 206, w: 70, h: 38 }` (el delfín queda a
la derecha, desde x = 801).
