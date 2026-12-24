# Guía de Estilo Visual

**Actualizada el 2026-11-07: el juego es de papel recortado, dibujado en código.** La §0
manda sobre todo lo que sigue. Las secciones 1 a 9 cuentan la dirección anterior
(marcador grueso y PNG generados) y quedan por las reglas que siguen valiendo: la marca
repetida (§5), la hoja como lugar (§7) y la tipografía (§8). Lo que digan de contorno
negro, de "sin sombra" o del generador de imágenes ya no rige.

---

## 0. Papel recortado, en código

Público: **chicos de 5 a 7 años que todavía no leen.** Nada de texto solo; todo se oye.

### 0.1 Cómo se ve

- **Piezas apiladas**, cada una con la misma sombra corrida. Sin contornos: una pieza se
  separa de su fondo por la sombra y por el color.
- **Bordes de tijera**: polilíneas con un temblor chico y sembrado (`puppet/geometry.ts`),
  que no cambia entre renders.
- **Colores planos.** Sin degradé, sin brillo pintado: un brillo es otra pieza pegada.
- **La interfaz es del mismo papel** (`puppet/chrome.ts`, `puppet/rig.ts`): globo, botones
  redondos, carteles, estrella, tarjetas. Una tarjeta tiene un borde de corte un poco más
  oscuro (`PAPER_EDGE`) y la sombra `PAPER_CARD_SHADOW`, nunca negro. El borde conserva el
  ancho que tenía, así no se mueve ninguna medida.
- **Los controles son objetos de papel, no un dibujito en un círculo** (`puppet/chrome.ts`,
  `puppet/PaperButton.tsx`). Volver y cerrar son el mismo cartel de madera con flecha, siempre
  arriba a la izquierda; el sonido es un parlante de papel, arriba a la derecha; "ver de nuevo"
  es una hojita con la línea punteada y el brazo del Pulpito dibujándola. Lo secundario es crema
  y madera, quieto. **Lo único dorado de una pantalla es la flecha grande**: la acción principal,
  una sola por pantalla, ninguna mientras se traza. Al tocar, la pieza baja sobre su propia
  sombra y rebota al soltar (sin movimiento con movimiento reducido). Un control mide 64 px en
  tableta; en un teléfono apaisado el papel baja a 52 px y la zona de toque sigue en 64.
- **La madera sostiene, el papel se gana.** Lo que agrupa cosas es una tabla de madera
  (`WOOD_BOARD`, `WOOD_EDGE` en `puppet/rig.ts`): la barra de avance, el estante de tarjetas
  de los chicos, el ropero. Un lugar vacío es un hueco en la madera; cuando el chico lo gana
  aparece una tarjeta de papel levantada (`detective/PaperSocket.tsx`).
- **Las marcas del camino también son papel** (`canvas/routeMarkers.tsx`): se empieza en la
  huella naranja (la voz la llama "la patita naranja"), una flecha del mismo naranja dice
  para dónde y una bandera verde está clavada en la meta. Son iguales en todos los niveles.
  La forma distingue inicio de meta, no solo el color.
- **El cuaderno es un objeto** (`screen/NotebookPaper.tsx`): tapa verde, argollas, hojas
  debajo y el renglón como una banda de papel. La letra guía es una tira crema con el
  recorrido en marrón claro.
  La libreta del detective usa la misma tapa y las mismas argollas.
- **Un camino son dos papeles** (`canvas/TraceCanvas.tsx`, `channelRim`): la tira y, debajo,
  otra un poco más ancha y más clara. El ancho que se puntúa no cambia.
- **La oscuridad tiene borde** (`canvas/NightEdge.tsx`): copas, pasto y estrellas en los
  márgenes, nunca donde hay algo escondido. Al encontrar todo, la luz termina de abrirse y
  quedan estrellas de papel (`canvas/NightStars.tsx`), sin discos de luz encima.
- **Cada palabra tiene su dibujo** (`puppet/words.ts`, `WORD_PICTURE_ART`): un objeto por
  palabra, en la hoja de 200 unidades, y se tiene que reconocer a 36 px.
- **Nada se esconde detrás de un botón** (`puppet/scene/scenes.ts`, `BUTTON_CORNERS`): el sol,
  la luna, los árboles y los techos dejan libres las esquinas del cartel y del parlante.
- **Nada se corta.** Una marca sola en un globo se achica hasta entrar (`markSizeIn`), y un
  animal que quedaría detrás del globo o de la flecha no se dibuja (`residentsInView`).
- **Lo que se limpia tiene cosas encima** (`canvas/CoverPieces.tsx`): dunas, charcos, hojas
  y espuma recortadas. Cada pieza se va entera en cuanto se limpia una parte de su lugar.
- **Ninguna pantalla es un fondo liso.** Las que son solo interfaz tienen su lugar
  (`puppet/scene/rooms.ts`): la entrada del zoológico detrás de los perfiles y el vestidor
  detrás del ropero.
- **Un botón con palabras es solo para adultos** y lleva la clase `cv-paper-btn`
  (`puppet/PaperButton.tsx`), con `--go` para la acción principal y `--clay` para borrar.
- **El ícono de la app es el Pulpito del juego.** Se dibuja desde el títere con
  `scripts/art/app_icons.cjs`; si cambia el personaje, se vuelve a correr.
- **Lo que se lee va oscuro sobre claro.** `CHROME_INK` pasa 7:1 sobre un botón y sobre el
  globo (`puppet/chrome.test.ts`).

### 0.2 Reglas que no se discuten

1. **Prohibidos `url(#)`, `mask`, `clipPath`, `pattern`, `filter` y gradientes en SVG.** Se
   hidratan en blanco en dispositivos reales (cabecera de `canvas/TraceCanvas.tsx`). Solo
   paths y transforms.
2. **Mientras se traza, solo se mueve lo que causa el dedo** (`docs/01` §5). Sin fondos que
   se muevan, sin música. Un personaje sobre la hoja va `still`; la vida va antes y después.
3. **Pose: un personaje mira al chico con la cabeza entera y se para sobre los pies.** La
   caja se mide del dibujo completo, accesorios incluidos: sacarle algo no lo mueve ni lo
   cambia de tamaño. Un accesorio nuevo tiene que entrar en la caja que ya tenía
   (`puppet/Puppet.test.tsx`).
4. **Las cejas nunca bajan hacia la nariz**: eso es enojo, y este juego no se enoja. Salen de
   `characters/face.ts` (`browPath`).
5. **El pico va detrás de la cabeza** en el orden de dibujo: pegado al frente parece una nariz
   postiza.
6. **Una marca es el rastro, nunca el animal**: la deducción tiene que tener algo que deducir
   (`docs/25` tanda 2.1). Y tiene que leerse repetida a 28 unidades, también en gris
   (`puppet/marks.ts`; una marca es un solo path, con huecos por sentido de giro).
7. **El trazo del chico es de él.** Se guarda lo que el dedo hizo, se ralea sin promediar y se
   dibuja con una curva que pasa por cada punto (`smoothStrokePath`). Nunca se lo acerca al
   modelo.
8. **Sin rojo de castigo, sin sonido de error, sin bloquear.**

### 0.3 Cómo se agrega un personaje

1. `puppet/characters/<nombre>.ts`: la paleta como constante y `draw<Nombre>(p: RigBuilder)`,
   que dibuja de atrás hacia adelante: `p.cluster` (piezas con sombra), `p.flat` (pegado sobre
   lo de abajo), `p.line`, `p.eye`, `p.mouth`. Devuelve la función que, para cada pose, dice
   dónde va cada parte. Los humores (`wave`, `cheer`, `scare`, `sad`, `sleep`) llegan solos.
2. Se registra en `puppet/characters/index.ts`: `centreX`, y `motion` si su pivote no son los
   pies del Pulpito.
3. Se engancha por la costura: una fila en `PUPPET_FIGURES` (`puppet/ArtFigure.tsx`) con el
   `href` de su entrada del registro. El títere ocupa la caja exacta del PNG, así toda medida
   (agarre, globo, zona de toque) sigue valiendo. Un personaje entra de a una fila.
4. Para un accesorio que no debe cambiar los cortes aprobados: `p.aside(semilla, …)`.
5. `puppet/cast.test.tsx` lo recorre solo: pose completa, sin `url(`, caja estable. Si vive en
   el mapa, agregarlo a `zoo/mapLife.ts` con su rutina.
6. **Se acepta con una captura lado a lado leída por una persona.** Un test no ve si tiene gracia.

Un objeto sin vida (piedra, flor, cartel) es una mini escena sin actor: `puppet/props.ts` o, si
es interfaz, `puppet/chrome.ts`. Una marca de pista va en `puppet/marks.ts`.

### 0.4 Cómo se agrega una escena

`puppet/scene/scenes.ts`, con `cutScene` de `puppet/scene/engine.ts`: un fondo plano y capas.
Se autora 2:1 con lo importante en el 4:3 central. Una capa puede tener `motion` (`sway`, `drift`,
`rays`, `bob`), que solo corre fuera de la hoja: el trazo la dibuja `still`. El corredor tiene que
leerse sobre todo color que pueda pisar (`coloursInReach`, con su test de luma en `puppet/scene/scene.test.tsx`).
Se engancha por `sceneFor` (`puppet/scene/Scene.tsx`).

**Un lugar no tiene ojos.** Quien vive ahí no se pinta: se para encima como residente
(`zoo/residents.ts`), leído de los mismos registros que el mapa, así la pecera está vacía
hasta que los peces vuelven y nadie tiene que acordarse. **Lo que una frase nombra está en
el lugar, entero, en toda forma de pantalla** (`NAMED_THINGS`, `puppet/scene/scenes.ts`):
dentro del 4:3 central y de las 924 filas que deja un teléfono apaisado. Las dos reglas las
guarda `zoo/residents.test.tsx`, que también ve un pez pintado si alguien vuelve a pintarlo.

### 0.5 El mapa y el Pulpito del chico

- **Mapa vivo** (`zoo/mapLife.ts`, `screen/LivingAnimals.tsx`): cada rescatado hace lo que
  aprendió, a lo sumo tres a la vez y por turnos; los demás no gastan nada. Con movimiento
  reducido nadie camina y un toque igual reacciona.
- **Recuerdo:** la línea real del chico queda como cinta junto a su animal.
- **Su Pulpito** (`zoo/pulpitoLook.ts`, clave `cursiva.pulpito.v1`): seis colores revisados contra
  sus ojos, su boca y su delantal, nunca un selector libre. Diez regalos, uno por animal
  (`WEARABLES`, `zoo/backpack.ts`), derivados de los niveles: no hay tienda ni moneda. Se ve en toda
  aparición por la costura. Dato corrupto = el Pulpito de siempre.

---

## 1. La dirección anterior: marcador grueso

Decidida el 2026-09-10, reemplazada por la §0.

Todo está dibujado con un marcador grueso.

- **Contorno negro, grueso, de grosor parejo, con puntas redondeadas.**

  *Esta viñeta se escribió bien, se "corrigió" mal el 2026-09-12 y se
  volvió a su forma original el mismo día. Vale la pena entender el ida
  y vuelta antes de tocarla otra vez.* Se cambió a "grosor no idéntico,
  con temblor" razonando que pedir una línea pareja empuja al generador
  hacia el vector limpio. **El razonamiento era plausible y el hecho lo
  desmintió:** el prompt acordado decía *even outlines of uniform
  weight*, la lámina que produjo es la que se aprobó, y esa lámina tiene
  mano —se nota dibujada— con el grosor bastante parejo. "Parejo" y
  "dibujado a mano" no son opuestos. El ancla del estilo es **la lámina
  aprobada**, no el razonamiento sobre ella.
- **El contorno es ACROMÁTICO: su tono es cero.** Ver sección 4. Esto ya
  falló dos veces —contornos a tono 217 (azul) y a tono 136 (verde)— y
  por eso ahora es una regla con nombre y con test.
- **Relleno plano que se pasa un poco del contorno**, como un dibujo de
  chico hecho prolijo. Ese desborde es deliberado: es lo que separa este
  estilo de un vector genérico.
- **Formas gordas y generosas.** Cero detalle fino: si un rasgo no se
  entiende a 24 píxeles, no va.
- **Un color plano por forma.** Nada de sombreado, ni volumen, ni brillo.

Se eligió sobre tres alternativas (cuaderno a mano, papel recortado,
sellos de tinta) por ser la más legible para un chico de cinco años y la
más difícil de saturar.

## 2. El personaje: un pulpo, y la lupa

El personaje es un **pulpo**. Por qué un pulpo y no una mano con lupa:
ocho brazos resuelven de una que el personaje pueda **mirar y recoger al
mismo tiempo**.

**Corregido el 2026-09-11.** El pulpo NO sigue la yema del dedo. Se queda
**parado en el inicio del recorrido**, y lo que sigue al dedo es la
**lupa** que sostiene. El chico arranca el arrastre desde donde está el
pulpo, "agarra" la lupa y recorre el camino con ella.

El motivo es de lectura, no de gusto: un pulpo de 96 unidades encima de
la yema tapa el corredor por el que hay que pasar, y tapa también las
pistas que se están encendiendo. La lupa es chica, es transparente en el
centro y es —literalmente— el objeto con el que uno mira. Separarlos
además le da un lugar propio a cada uno: el pulpo marca **de dónde
saliste**, la lamparita marca **adónde vas**.

Consecuencia práctica: la lupa se centra en **la lente**, no en su
bounding box. El mango tira el centro geométrico un cuarto de ancho
fuera del cristal, y el cristal es lo que tiene que quedar sobre el dedo.
Lo resuelve `build_art.py` con padding, no el renderer con un offset
mágico.

## 3. Restricciones técnicas (no son gusto, son el motor)

Un asset que no las cumpla hay que rehacerlo.

- **PNG ráster, vía `<image href="/art/...">`.** *Esta regla decía "SVG,
  un `path` por forma, nada de PNG". Se enmendó el 2026-09-11, y conviene
  saber por qué antes de volver atrás.* El arte que se dibujó es
  multicolor y tiene brillos especulares —el cristal de la lupa y el de
  la lamparita leen como vidrio justamente por eso—, y no hay en esta
  máquina potrace, Pillow ni ImageMagick. Ninguna herramienta disponible
  podía vectorizarlo sin tirar a la basura lo que lo hace funcionar. El
  motivo original de la regla era el escalado en tablets, y los fuentes
  vienen a 1254px contra marcas que se dibujan a 20-30 unidades: sobra
  resolución por un factor de cuarenta. La regla se enmienda, no se
  finge.
- **El arte no se embarca como se dibuja.** `scripts/art/build_art.py`
  deriva todo lo de `client/public/art/` desde `art-source/`: recorta,
  escala, recolorea a la paleta y corta los tapices de suelo en marcas
  sueltas. 9,0 MB de fuentes → 850 KB embarcados. Un asset nuevo entra
  por ahí, nunca a mano.
- **Prohibido `url(#...)`**: sin degradados, sin filtros, sin máscaras,
  sin `clipPath`, **sin `pattern`**. En este repo eso **hidrata en blanco
  en dispositivos reales** — está documentado en
  `client/src/canvas/TraceCanvas.tsx:63-84` con la cicatriz
  correspondiente. `<image href>` sobrevive esta prohibición: no necesita
  `defs` ni un id que resolver contra la URL base del documento.
  Una `url('/fonts/...')` de CSS tampoco es lo prohibido: la veda es
  sobre la forma con `#`, la referencia a un fragmento.
- **Esta prohibición es la que decide cómo se textura el suelo.** No hay
  forma de rellenar el corredor con una textura: teselar pide `pattern`,
  y confinar la textura a la forma irregular del corredor pide
  `clipPath`. Por eso el suelo se **dispersa como marcas sueltas**
  posicionadas contra el eje del corredor, que es el mismo idioma que ya
  usan las pistas. Ver `client/src/canvas/groundScatter.ts`.
- **Centradas en el origen**: el `(0,0)` es el centro visual de la marca,
  porque el motor la rota para seguir la tangente del camino. Excepción:
  los animales llevan el origen en las patas, así se paran sobre la línea
  del suelo.
- **Un color por forma.** Cada marca tiene dos estados —apagada y
  ganada— y el cambio es un swap de `fill`. Una forma con seis colores
  internos rompe eso.
- **Tamaños** sobre el lienzo de `1000×600`: marcas de pista ~20-30 de
  alto, pulpo ~60, animales ~140.

## 4. Paleta

Son los valores que ya están en `client/src/detective/palette.ts`. El
arte generado tiene que usar estos, no aproximaciones.

| Uso | Hex |
|---|---|
| Papel / fondo | `#fdfcf7` |
| Contorno del arte | `#1a1a1a` |
| Trazo del chico (`INK_COLOR`) | `#1e293b` |
| Pista apagada | `#838383` |
| Gotita de agua | `#3f6f8f` |
| Grano de maíz | `#b8912f` |
| Huella | `#000000` |
| Pluma | `#2f6b5c` |
| Lamparita encendida | `#f2d377` |

**El contorno del arte y el trazo del chico NO son el mismo color, y
confundirlos fue un error real.** Hasta el 2026-09-12 esta tabla tenía una
sola fila, `Tinta / contorno: #1e293b`, y `build_art.py` mandaba todo píxel
de contorno a ese valor. `#1e293b` tiene **tono 217° y saturación 0,33: es
azul pizarra.** Medido sobre el arte embarcado, era el segundo color más
frecuente de cada marca, entre el 25% y el 30% de sus píxeles opacos — y una
marca se dibuja unas 35 veces por nivel, así que el azul era el color más
repetido de la pantalla.

`INK_COLOR #1e293b` es el lápiz del chico y está bien que sea un gris
azulado: es su trazo, tiene que distinguirse del mundo. `ART_OUTLINE
#1a1a1a` es la línea de marcador del mundo dibujado. **Su tono debe ser
cero**, y `palette.test.ts` lo afirma, porque esto ya falló dos veces: azul
en las pistas y verde (`#19241c`, tono 136°) en las matas de pasto.

**El color es la recompensa.** Una marca sólo toma color cuando el chico
la recoge. La huella es la excepción y va a negro, no a un color, porque
una huella en la tierra no tiene color propio.

**La recompensa es el TONO, no el contraste. Confundirlos costó el defecto
del 2026-09-12 y esta guía tiene parte de la culpa por no decirlo.** "Pista
apagada" quería decir *sin color*, y se implementó como *casi invisible*:
`CLUE_DRAINED` era `#c8cdd2`, elegido cuando el corredor era papel casi
blanco (`#fdfcf7`, luma 252), contra el que separaba 48. Cuando la hoja
ganó suelo (sección 7) el corredor pasó a `CORRIDOR_EARTH #d9c3ae`, luma
199, y ese mismo gris quedó a 5 de su fondo. Nadie lo revisó porque nada
estaba mal escrito: un valor correcto en su contexto se volvió incorrecto
cuando el contexto se movió abajo suyo. Medido sobre el arte embarcado,
una mata de pasto separaba 79 de SU fondo y se dibujaba hasta 1,9 veces
más grande que una pista. Al chico se le pedía buscar lo menos visible de
la pantalla.

Entonces la regla, dicha entera:

- Una pista apagada es **acromática** —saturación cero, sin excepción— y
  **legible**: separa al menos 55 de luma del suelo que tiene abajo.
  `#838383` separa 68 de la tierra y 76 del campo.
- Ganar una pista es **ganar tono**. `PRINT #000000` es la única que no
  tiene tono para ganar, y paga en luma: 131 de salto contra el gris
  apagado.
- Consecuencia aceptada a sabiendas: una pista apagada ahora tiene MÁS
  contraste de luma contra la tierra que `BUBBLE` o `KERNEL` ganadas. No
  es un problema de lectura —esas dos son saturadas contra arcilla de
  croma bajo, y las lleva el tono—, pero significa que en esta paleta la
  luma ya no se puede leer como señal de recompensa.

**Y la jerarquía es una regla, no una cuestión de gusto.** Una pista
apagada tiene que separarse de su suelo **más** que cualquier marca
decorativa del suelo se separa del suyo, y no puede dibujarse **más
chica** que ella. Lo afirma `client/src/detective/artHierarchy.test.ts`
sobre los PNG embarcados —no sobre el arte fuente, porque el `mute()` del
pipeline es el que decide la mitad decorativa de la comparación.

**El arte se recolorea a estos valores, no se aproxima.** Lo dibujado
venía cerca pero no igual —la gota en `#3090c0` contra `POND #3f6f8f`, el
maíz en `#d89018` contra `KERNEL #b8912f`—, y no es una diferencia de
redondeo: `palette.test.ts` afirma bandas de matiz y croma contra
`GOAL_COLOR` y `HAZARD_COLOR` que los valores crudos no cumplen. El
recoloreo vive en una tabla auditable de `build_art.py`, no en un editor
de imágenes.

**Cuatro excepciones, y sus razones.**

1. **Los cuatro animales** conservan su color dibujado. En la pantalla de
   deducción el animal ES la respuesta; ahí el color no decora, informa.
2. **El pulpo y la lupa** conservan su color de **relleno** — el naranja
   del pulpo vale la pena, son la presencia del chico en el mundo y están
   siempre visibles. **Su contorno NO es una excepción: sigue la regla
   general.**

   *Acotado el 2026-09-12.* Esta excepción decía "conservan el suyo", sin
   distinguir relleno de contorno, y con eso estaba **preservando una
   deriva en vez de proteger una decisión**. Medido sobre las fuentes:
   `pulpo con lupa.png` trae contorno `#021d41` a tono 214° con
   **saturación 0,94**, y `pulpo oficina.png` `#011a45` a tono 218° con
   **0,97**. Eso no es un negro frío, es azul marino saturado, y no es lo
   que pedía el prompt acordado —*bold, even BLACK outlines*— ni lo que
   tiene la lámina aprobada. Dos assets quedaron con un sistema de
   contorno propio y el resto del juego con otro.

   **Los dos hay que regenerarlos con el bloque de la sección 9.** Hasta
   que eso pase, son el único arte del juego que no cumple la sección 1.
3. **El suelo tiene color, pero apagado.** Ver sección 7.
4. **Las criaturas del Nivel 3 (la medusa y la estrella de mar) conservan
   su relleno**, con la misma razón que el punto 1: son seres vivos en el
   mundo, no una pista, y ninguna de las dos aparece nunca al lado de una
   marca de pista.

   Acá la regla necesitó una tercera vía, y se descubrió por las malas la
   tercera vez en este mismo cambio: `medusa.png` y `estrella de mar.png`
   traían un contorno azul marino (croma ≈118 y ≈122 sobre 255) contra el
   `ART_OUTLINE` acromático de todo el resto del mundo dibujado — diez
   veces más saturado que el defecto del pasto (`#19241c`, croma 11) que
   ya está documentado más abajo. `build_art.py` distingue ahora tres
   clases de arte, no dos:
   - **Recoloreado a un token de la paleta** (las pistas, la lamparita):
     pasa por `recolour()`, un color plano por marca.
   - **Relleno dibujado, contorno del mundo** (las props del mundo
     dibujado paradas sobre la hoja, como la medusa y la estrella de
     mar): pasa por el tercer modo del pipeline, `recontour`, que manda
     sólo los píxeles del CONTORNO a `INK` y no toca ningún relleno. No
     inventa un color nuevo: `ART_OUTLINE` ya existía.
   - **Todo tal como se dibujó** (los cuatro animales de deducción):
     nunca pasa ni por `recolour` ni por `recontour`, porque nunca están
     parados al lado de una pista — están solos en la fila de deducción.

   Los dos archivos miden hoy `#1a1a1a` en el 95% de su contorno; el 3-4%
   restante es el fleco del recorte donde el contorno se funde con un
   relleno saturado. `client/src/detective/artHierarchy.test.ts` lo
   guarda con un test que junta por prefijo (`goal-*`, `hazard-*` — así
   una prop futura entra sola, sin que nadie tenga que acordarse) y exige
   que como máximo el 25% del contorno de una prop cargue color.

   **Dicho con toda honestidad, no escondido:** `carrier-octopus.png`
   mide 97% de su contorno con color, el peor caso de todos, y se dejó
   así a propósito. La sección 2 de esta guía hace de esa línea azul
   parte de la cara del personaje, así que tocarla es una decisión de
   dirección de arte y no del pipeline. El pulpo queda fuera del glob
   `goal-*`/`hazard-*` porque no es una prop, así que el test nuevo no lo
   está exceptuando por nombre: simplemente no lo alcanza.

## 5. La regla que decide todo: la marca repetida

**La huella se dibuja unas 40 veces por nivel.** Es el elemento más
repetido del juego y el que decide si el rastro se lee como un camino o
como suciedad.

Un asset puede quedar hermoso en una lámina y arruinarse al repetirse.
Antes de aceptar cualquier marca de pista, hay que verla **repetida a lo
largo de una curva**, no sola. Y las huellas **alternan izquierda y
derecha**: la alternancia es lo que hace que una huella lea como "alguien
caminó por acá"; la forma sola no alcanza.

## 6. Dónde entran los assets

Todo el arte vive detrás de un registro tipado en
`client/src/detective/assets.ts`. El registro apunta a PNG exportados en
`client/public/art/`, y esos PNG salen de las fuentes de `art-source/`
mediante `scripts/art/build_art.py`. La jerarquía es esta:

1. `art-source/` es la fuente autoral aprobada.
2. `scripts/art/build_art.py` valida tamaños/fuentes y deriva los PNG
   embarcados.
3. `client/public/art/manifest.json` registra lo emitido.
4. `client/src/detective/assets.ts` copia los `href` y tamaños que consume
   el juego.

Reemplazar un placeholder por arte real es reemplazar la fuente en
`art-source/` y volver a correr el pipeline; no se edita a mano el PNG
embarcado ni se inventan tamaños en el registro.

## 7. La hoja es un lugar (deuda saldada el 2026-09-11)

Decía: *"la hoja parece un diagrama en vez de un lugar"*. Eran tres
causas distintas, y hubo que arreglar las tres:

1. **El rectángulo gris con `rx=12`.** La esquina redondeada es la mitad
   de lo que hacía leer la hoja como una **tarjeta apoyada sobre una
   página**. Ya no hay `rx`.
2. **Un tercer blanco roto.** El `preserveAspectRatio="xMidYMid meet"`
   deja franjas de letterboxing, y esas franjas mostraban el `#faf8f5`
   de la página — distinto del papel `#fdfcf7` y distinto de la pared.
   Ese desajuste era lo que dibujaba el borde de la tarjeta. Ahora la
   página continúa el mundo.
3. **La pauta recortaba la hoja.** `drawingBand()` limitaba la banda a
   ~440 de las 600 unidades por los renglones, en niveles
   `surface: 'blank'` donde no se dibuja ni un renglón. En blanco, la
   hoja va entera.

**El suelo.** Campo de pasto afuera, tierra pisada en el corredor, y
marcas de pasto y de barro dispersas encima.

Los dos tonos base son `GROUND_FIELD #c9d7bd` y `CORRIDOR_EARTH #d9c3ae`,
y son deliberadamente de croma bajo. **Se probaron los dos tratamientos
contra un render antes de elegir.** A saturación plena el campo verde se
come la regla de la sección 4 —pasa a haber color decorativo en la
superficie más grande de la pantalla— y además choca de frente con
`PLUME #2f6b5c`, que es el color *ganado* del rastro de plumas: la
recompensa terminaría pareciendo decorado.

**Cómo se pide un asset de suelo.** No pidas un tapiz que se repita:
el pipeline recorta matas sueltas igual, y en un tapiz denso las matas se
tocan y cada recorte se lleva pedazos de las vecinas. Pedí **una lámina
de matas separadas, con aire alrededor de cada una**. Y pedí variación de
**forma**, no de tamaño: anchas y bajas, altas y angostas, inclinadas por
el viento, ralas y desprolijas. Ocho abanicos simétricos del mismo dibujo
a distinta escala se leen como un sello a las treinta repeticiones.

Dos reglas que salieron de equivocarse:

- **Una hoja suelta no es una mata.** Recortada y esparcida sola lee como
  un poroto. Por eso hay un piso de área, y es **por fuente**: en el
  pasto descarta hojas sueltas, en el barro tiene que ser casi cero
  porque ahí una mancha chica es una piedrita, que es justamente de lo
  que el barro tiene que estar hecho.
- **Un bounding box no es una forma.** Recortar por caja se lleva las
  esquinas de las vecinas, y se veían como astillas oscuras flotando al
  lado de cada mata. Hay que quedarse con el blob conectado, no con la
  caja.

El pasto lleva **12 variantes y el barro 8**, a propósito: el pasto cubre
todo el campo a tamaño completo, donde una silueta repetida canta; el
barro va chico, adentro del corredor y medio tapado por el propio rastro
del chico.

**El suelo se dibuja más chico que una pista, y eso también es regla.** El
pasto iba a 30-52 unidades contra pistas de 28 —la decoración era hasta
1,9 veces el tamaño de lo que hay que juntar—, y el 2026-09-12 bajó a
18-26. El paso de la grilla bajó con él, de 76 a 58: la cobertura va como
`tamaño² / paso²`, así que achicar las matas sin cerrar la grilla deja el
campo pelado, que es justamente lo que el `contour_lift` se había
inventado para evitar. Los dos se mueven juntos o ninguno.

**Y una trampa que costó una iteración:** apagar sólo los rellenos no
alcanza. El contorno dibujado del pasto viene en `#19241c`, a un pelo de
la tinta `#1e293b`. Con ~130 matas contra ~35 pistas, el ojo se iba al
pasto y no al camino. Los contornos del suelo necesitan su propia
palanca, más dura que la de los rellenos — es el parámetro
`contour_lift` de `build_art.py`. Bajar la densidad en cambio deja
peladas.

**Y la misma lección una vuelta más, el 2026-09-12.** La palanca de los
rellenos pesaba por luma (`toward * luma/255`), o sea que mezclaba más
fuerte los rellenos CLAROS. Sobre un suelo claro eso está al revés: un
relleno claro ya casi no tiene contraste que entregar, y los oscuros —los
que cargan todo el contraste— eran justo los que la palanca no tocaba.
Medido: subir `toward` de 0,42 a 0,78 movía el barro más ruidoso de 85 a
71, casi nada. Ahora los rellenos mezclan con un `toward` plano y el
mismo barro cae a 19-39.

**Y esto no es sólo de los casos.** El split `isCaseTrail`/`inDetectiveWorld`
(`docs/03` §7, `client/src/levels/world.ts`) hizo que el suelo, la tinta de
barro y el pulpo pasaran a depender de estar EN el mundo, no de llevar una
pista — así que Nivel 3 (`docs/11`) pisa el mismo campo y el mismo corredor
de tierra sin ser un caso: sin pista, sin riel, sin deducción, la medusa es
sencillamente la meta.

Ahí salió un problema nuevo, porque los cuatro desafíos del agua son los
primeros niveles con suelo y sin laberinto a la vez — hasta entonces las dos
cosas siempre habían venido juntas. El corredor de tierra sólo se pintaba
adentro de `{corridor && mazeOn}`, así que el canal les salía en
`CORRIDOR_FILL`, el gris azulado pensado para una hoja sin suelo, y lo único
que marcaba el camino era la ausencia de pasto encima — en un nivel cuya
regla entera es quedarse adentro del canal. El arreglo corre ese bloque a
`mazeOn || ground` y deja el rectángulo sólido sólo para el laberinto: un
nivel con suelo y sin laberinto también recibe `CORRIDOR_EARTH`, la misma
tierra pisada de los rastros, y conserva su línea de forma.

## 8. Tipografía: Nunito

Hasta el 2026-09-11 la app **no declaraba ninguna tipografía**. Ni una
`font-family` en todo el repo, ni un `@font-face`, nada en el
`index.html`. Todo el texto salía con la fuente por defecto del
navegador, o sea Times New Roman en buena parte de los dispositivos, y
una cara distinta en cada uno.

Va **Nunito**, y la razón sale de la sección 1: la dirección pide
*"puntas redondeadas"* en todo el trazo, y Nunito tiene terminaciones
redondeadas. Es la misma regla aplicada a la letra.

- Archivo local en `client/public/fonts/nunito.woff2`. Variable, 35 KB,
  un solo archivo cubre de peso 400 a 900. Sin CDN, sin pedido de red,
  funciona offline.
- Se declara en `client/index.html`, no en `LAYOUT_CSS`. `LevelMap` y
  `MainScreen` usan estilos inline y nunca ven `LAYOUT_CSS`; la raíz del
  documento es el único lugar que las alcanza a todas.
- **La palabra "PISTAS" del riel es texto tipografiado real, no una imagen**
  (D6 enmendada por `case-registry-and-captions`; la decisión original — seis
  polilíneas dibujadas a mano, cuatro tests fijando su geometría — quedó
  obsoleta en cuanto la app declaró Nunito en la raíz del documento, §8 más
  arriba). Lo que D6 protege ahora no es "nunca texto": es que **ningún texto
  aparezca solo**. `PISTAS` puede ser un `<div className="pistas-word">`
  porque el propio riel (`pistas-bar`) siempre trae también las imágenes del
  farol y de cada pista rasterizada al lado — la palabra nunca es la única
  portadora de sentido en ese contenedor. Esa regla es código, no
  convención: `client/src/detective/captionAudit.ts` la audita
  (`CAPTION_CONTAINERS`, `auditCaptions`) y `client/src/detective/
  CaptionedArt.tsx` es el único componente que puede crear un par
  imagen+palabra fuera del riel, con `label: string` obligatorio a nivel de
  tipo. Ver `client/src/detective/PistasRail.tsx`'s propio comentario de
  módulo para el detalle de la transición.

---

## 9. El bloque de estilo (pegar TAL CUAL en el generador)

*Esta sección faltaba y esa ausencia fue un error con consecuencias. Entre
el 2026-09-10 y el 2026-09-12 el estilo sólo existía descrito en prosa
acá arriba, así que cada vez que se generaba un asset había que
reconstruir el prompt de memoria — y derivaba. La prosa es para entender
por qué; **esto es lo que se pega**. Si cambia el estilo, cambia acá.*

Va en inglés a propósito: los modelos de imagen rinden bastante mejor.

```
Style: a single 2D game asset drawn with a thick felt-tip marker, by
hand. Dark outline #1a1a1a, thick, with rounded ends. The line is
HUMAN, not vector: slight wobble along the stroke, small variation in
thickness, curves that do not close perfectly. Flat colour fill that
overshoots the outline slightly on one side and falls short on the
other, like a child colouring in tidily. Chunky, generous shapes with
no fine detail. Flat colours only.

Do NOT produce: smooth vector or clip-art lines, a logo, gradients,
soft or drop shadows, glow, 3D shading, bevels, outlines in any colour
other than #1a1a1a, texture noise, photorealism, or a background.

Plain white background, object centred and isolated, nothing else in
the image.
```

Después del bloque va **una sola línea** describiendo el objeto y su
color de relleno en hex. Ejemplo completo:

```
<bloque de estilo>

A single feather, seen from the side, pointing UP. Fill #2f6b5c.
```

### Variante para fondos de sector

El bloque de arriba termina en "fondo blanco, objeto aislado", y para un
fondo de sector eso es exactamente lo contrario de lo que se pide. Para un
fondo se pega el bloque **sin su último párrafo** y en su lugar va esto:

```
This is a FULL-BLEED background for a children's game, landscape 3:2
(1536x1024). It is a PLACE, not a band: the scenery has to look like one
continuous scene. Decoration lives only along the top and bottom edges
and ends with an ORGANIC edge (bushes, tufts, rocks, ripples), never with
a straight horizontal line. Between those edges the ground is ONE flat
colour with nothing on it at all: no tufts, no marks, no flowers, no
texture. Every shape has a flat colour fill; #1a1a1a is only ever the
outline, never a fill. No animals, no characters, no text, no shadows.
```

Y después la línea del lugar con sus colores, incluyendo **el hex exacto
del suelo y las filas que tienen que quedar planas**. Esto no es gusto:
`build_art.py` afirma que la franja es de un solo color fila por fila,
porque ahí se dibuja el corredor. Un fondo cuya franja tenga una mata
metida no pasa. Y la luma del suelo decide qué tintas son legibles encima
(sección 4), así que un fondo nuevo conserva la luma del que reemplaza
salvo que se decida cambiar las tintas a la vez.

### Placeholders y protección de fuentes

`make_placeholders.py` existe sólo para crear las seis fuentes provisorias que
faltaban en esta rama: `fondo recinto monos.png`, `fondo sendero.png`,
`pulpo cuidador.png`, `cartel peces.png`, `cartel tortugas.png` y
`cartel monos.png`. Esas fuentes están por debajo del contrato visual de esta
guía; no son autorización para regenerar arte aprobado.

Regla operativa: si el archivo ya existe en `art-source/`, el generador lo
saltea y lo trata como fuente autoral protegida. En modo `--dry-run`, sólo
informa qué crearía y qué saltearía: no crea archivos ni directorios. La
integración del build/export y sus fallos atómicos quedan para la unidad U12;
U3 sólo protege la generación segura de placeholders.

### Reglas que se pegan junto al objeto

- **Las marcas de pista apuntan hacia ARRIBA.** El motor las rota para
  seguir la tangente del camino y asume que el "adelante" del dibujo es
  hacia arriba. Si vienen acostadas, salen todas torcidas.
- **Las huellas se piden en par**, izquierda y derecha espejada. La
  alternancia es lo que hace que un rastro se lea como "alguien caminó
  por acá"; la forma sola no alcanza (sección 5).
- **Cada pista se pide dos veces**, una con su color ganado y otra en
  `#838383`. El pipeline recolorea igual, pero la forma tiene que
  funcionar en los dos estados.
- Los animales llevan **el origen en las patas** y todos la misma
  altura, así se paran sobre la misma línea de suelo.

### Nunca uses un asset existente como referencia de contorno

Pedir *"mirá `pulpo con lupa.png` y copiá ese estilo"* es lo natural y es
justo lo que falló. Ese archivo tiene el contorno a **saturación 0,94**, y
quien escribió ese prompt lo describió con total exactitud: *"contorno azul
marino"*. El prompt era fiel; la referencia era la equivocada.

**El bloque de arriba es la única referencia de contorno.** Un asset
existente sirve como referencia de *personaje* —qué cara tiene el pulpo,
cuántos brazos, de qué color es— pero nunca de línea. Si querés anclar a
algo dibujado, anclá a la **lámina aprobada**, no a un asset suelto que
puede haber derivado.

### Checklist para rechazar en cinco segundos

Antes de meter un asset al pipeline, mirá sólo esto:

1. **¿El contorno es gris/negro neutro?** Si tira a azul o a verde, se
   rechaza. Es el error que más veces se repitió.
2. **¿La línea tiembla?** Si es una curva perfectamente lisa, es vector,
   no marcador.
3. **¿El relleno se pasa de la línea en algún lado?** Si calza perfecto,
   es vector.
4. **¿Se entiende a 24 píxeles?** Achicalo y miralo. Las marcas se
   dibujan a 20-30 unidades, no al tamaño de la lámina.
5. **¿Aguanta repetido?** Pegalo unas treinta veces en fila. Es la
   prueba que más assets reprueba (sección 5).
