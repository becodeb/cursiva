# 31. La página del cuaderno (calentamiento diario)

Base: práctica espaciada y recuperación de lo ya aprendido (`docs/25`). Un chico que vuelve al día
siguiente escribe mejor si antes repasa, sin guía nueva, lo que ya sabe.

## Qué es

La primera vez que el chico abre el mapa en un día nuevo, Pulpito dice "¡Primero, una página del
cuaderno para calentar la mano!" y el foco (oscurecido, anillo y flecha) queda sobre él. Al tocarlo
se juegan hasta tres niveles que ya existen, uno detrás del otro, con una cinta de papel arriba
("Página del cuaderno", tres puntitos que se llenan). Al terminar: "¡Página lista!", y se vuelve al
mapa, donde el camino sigue como siempre. No es una parada del recorrido: no registra ni desbloquea
nada (los niveles se guardan como siempre, porque son los mismos).

## Qué trae (`zoo/dailyPage.ts`, `dailyPage(records, hoy, últimoDía)`)

Una letra "aprendida" es la que tiene archivada su `-memoria`.

1. **La letra más floja:** la aprendida cuya `-memoria` tiene la menor `bestAccuracy` (empata: más
   fallos seguidos, más intentos, la más vieja en el orden de enseñanza). Se juega su `-copia`.
2. **Una palabra de dos letras** ya archivada (`palabra-un`, `-no`, `-la`, `-el`) cuyas letras están
   todas aprendidas; la de menor `bestAccuracy`.
3. **Una palabra más larga** (`palabra-mano`, `-ola`, `-luna`), igual.

Lo que no se puede ofrecer se salta. No hay página si hay menos de dos letras aprendidas, si hoy ya
se ofreció, ni en el primer día del chico (no hay sello: no hay nada de ayer).

## El sello del día

Clave por chico `cursiva.lastday.v1` (`PER_CHILD_KEYS.lastDay`), día local `YYYY-MM-DD`. Viaja en
la instantánea de sincronización y gana el día más tardío; nunca se retrocede.

- Se sella al **completar** la página (en `GameScreen`).
- Si el chico se va a la mitad, no se sella: el mapa la ofrece de nuevo ese mismo día.
- Cuando el mapa abre y no corresponde página (poca letra aprendida, primer día), sella el día para
  que mañana sí pueda haberla. La página se calcula **antes** de sellar.

## Para docentes y desarrollo

`?dev&debug=pagina` (solo modo dev o docente, como `?nivel=`) fuerza la página en cada visita al
mapa, sin mirar el sello. Necesita dos letras aprendidas: se siembran en una primera carga con
`?dev&debug=progreso:m-memoria,n-memoria,...` (un solo `debug` por URL; el progreso queda guardado
para la segunda carga).

El registro de actividad anota `daily-page` con `step: start` / `step: complete` y los ids.
