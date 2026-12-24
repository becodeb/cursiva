# 30 — Segunda parte: los carteles borrados

> Desde 2026-12-24 la historia solo presenta cada letra (calco, punteado y copia). La memoria, los
> dictados y el repaso pasaron a las páginas del cuaderno: `docs/32_EL_CAMINO_LENTO.md`.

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
"¡Ya sabés todas las letras! ¡El zoológico abrió otra vez!"
(`FINALE_LINE`, `screen/ZooMap.tsx`). El final llega recién después del último
cartel, el de la entrada.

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

El cartel del pato quedó debajo del pato, `{ x: 688, y: 206, w: 70, h: 38 }`
(el delfín queda a la derecha, desde x = 801).

## Tramo 1: la caja de letras (t, i, p) y el cartel del pato

Hecho (tarea T2 de `odd/tasks/tramo-1-carteles.md`). Después de los carteles de
la llama y el mono, Pulpito encuentra junto al estanque una caja con letras
nuevas ("¡Mirá! Una caja con letras nuevas. ¿Las aprendemos?") y después se
escribe el cartel del pato.

- **Recorrido**: `tip-puente` y `cartel-pato` al final de `JOURNEY`; las dos
  paradas son del estanque (`letters-tip`, `signs-pato`).
- **Capítulo `letters-tip`** (`CHAPTER_LEVEL_IDS.tip`): puente de picos
  (`tip-puente`, generador `peaks` de `levels/paths.ts`), te (calco, punteado,
  copia, memoria), i como segunda letra (calco, copia, memoria), las palabras
  `tu` y `ti`, pe (cuatro pasos) y `pan`, `tapa`, `pino`.
- **Sesiones de cinco niveles o menos**: puente + te; i + `tu` + `ti`; pe; las
  tres palabras. `te` y `pe` cortan con `sittingEnd` en su memoria; `ti` corta con
  `sittingEnd` en la palabra (el recuerdo dice la palabra y que se vuelve al mapa).
- **Cartel**: `cartel-pato` con la palabra `pato`, en `SIGNS`, `SIGN_LEVEL_IDS.pato`
  y `SIGN_SPOTS.pato`.
- **Página del día**: `zoo/dailyPage.ts` ya lee `LETTER_LEVELS` y `WORDS`, así que
  toma t, i, p y las palabras nuevas sin cambios.

### Letras con puntito o rayita (pen lift)

La i y la t se escriben en dos trazos: el cuerpo y, al final, el puntito o la
rayita. Lo mismo en las palabras: el trazo corrido y después cada rayita y cada
puntito, en el orden de la palabra (`buildWord` devuelve `segments`).

- El nivel tiene un camino por trazo (`paths`), `mustBeContinuous: false` y
  `rules.strokeCount` con la cantidad de trazos: los levantados de dedo que el
  dibujo pide son gratis, los demás restan fluidez.
- En copia y memoria (`freehand`) se cuentan todos los trazos y la caja del
  modelo es la de la letra entera; el puntito corto no se toma por un toque suelto.
- Cada levantada se juzga con la parte de la letra que ya está escrita (`judgeUnfinishedLetter`,
  `screen/levelCompletion.ts`): si el cuerpo está bien no es un intento, la tinta queda y la patita
  pasa al trazo que sigue; si está mal se dice ahí mismo. Vale para cualquier cantidad de trazos.
- El puntito también se hace con un toque, y uno muy chico se toma como del tamaño del modelo (`fullDots`).
- La rayita y el puntito van al final: si se hacen antes del cuerpo, el orden falla.
- Los trazos se remuestrean por separado (`letters/svgLetter.ts`): antes, el salto
  entre el cuerpo y la rayita se dibujaba como una línea y tenía puntos de control
  en el aire.
- Tamaños: la t llega a 3/4 de un palo (zona `semialta`, línea 240); en la i solo
  el cuerpo fija el tamaño (`FIT_ON_MAIN_SPAN_CHARS`), el puntito queda arriba.
  El morph de letra usa solo el cuerpo.
- Las imágenes de revisión salen con `node client/scripts/render-letters.mjs <carpeta>`.

## Tramos 2 a 6: el resto del abecedario (2026-12-24)

El orden junta letras que empiezan con el mismo gesto o que abren palabras que un
chico conoce, y cada cartel llega apenas están sus letras.

| Caja | Letras | Palabras | Dictado | Carteles que siguen |
|---|---|---|---|---|
| `dgr` | d, g, r | dedo, gato, rana, loro, papá, mamá | gato | tortuga |
| `csf` | c, s, f | casa, sol, foca | sol | delfín |
| `vbj` | v, b, j | vaca, bebé, ojo | vaca | oveja, abeja, víbora |
| `hyz` | h, y, z | yo, hola, taza, zapato | | erizo, pez |
| `enie` | ñ | niño | hola | |
| `qkxw` | q, k, x, w | queso, koala, taxi, kiwi | koala | zoo (la entrada) |

- **Sesiones** de cinco niveles o menos, como antes. La primera letra de la caja
  lleva los cuatro pasos; las siguientes saltean el punteado
  (`RESTING_LEVEL_IDS`: el nivel existe, la historia no lo pide).
- **Sin niveles puente**: los gestos previos ya se practicaron en la parte 1.
- **El nombre de la letra y su palabra** ("la de, de dedo") salen de la tabla
  `LETTERS` y se dicen en cada paso, para unir forma, sonido y sentido.
- **Dictado** (`dictado-<palabra>`): la palabra se dice y se escribe sin guía, una
  por caja como cierre. Todas las palabras tienen el suyo porque la página del
  día los usa (`docs/31`).
- **Dibujo de la palabra**: `detective/wordArt.ts`, una fila por palabra. Se ve en
  la hoja, arriba a la izquierda, y en el recuerdo. Una palabra sin fila no
  muestra nada.
- **Cartel de la entrada** (`GATE_SIGN`, `zoo/signs.ts`): no es de un animal, así
  que no espera a ninguno ni provoca saltito. Es la última parada.
- **ids**: la ñ se escribe `enie` (`enie-calco`, `palabra-ninio`) y las tildes se
  caen (`palabra-papa`). La clave de la tinta guardada sí es la palabra real.

### Tildes, ñ y x

- `letters/accents.ts` arma á é í ó ú ñ con el cuerpo de la letra ya dibujada y una
  marca corta. La marca va al final de la palabra, como el puntito.
- Una x en el medio de una palabra parte el cuerpo en dos trazos: el lápiz se
  levanta para la segunda línea de la x y sigue desde ahí. La bandera de llegada
  va al final del último trazo largo (`writingEnd`, `screen/notebookStep.ts`).

Verificado con trazos simulados y capturas. Falta probarlo con chicos y en una
tablet real.
