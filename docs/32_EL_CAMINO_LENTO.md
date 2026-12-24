# 32. El camino lento: páginas del cuaderno entre letra y letra

Pedido de Becode (2026-12-24): que un chico pueda jugar una hora por semana todo el año, o todos
los días un par de semanas, sin tiempos impuestos; que siempre tenga algo para hacer y avance; que
practique con guía, primero de a una letra y después juntas, sin escribir de memoria enseguida; que
no se frustre ni se aburra.

## Cómo se avanza

1. **La historia presenta** cada letra en una sentada: calco, punteado y copia con el modelo al
   lado. Ya no pide escribirla de memoria, ni trae dictados.
2. **El cuaderno la practica**: en el mapa, Pulpito ofrece páginas (2 después de la eme, hasta 8 por
   letra) antes de que aparezca la letra siguiente, y 2 más después de cada tanda de palabras.
3. **Al terminar la historia** (página 229) el cuaderno sigue solo, sin final, por temas:
   animales, familia, comida, naturaleza, casa, juegos y cuerpo, ocho páginas cada uno.

No hay reloj ni calendario en ninguna parte. Lo único que cuenta son las páginas terminadas, así que
una hora por semana y una hora por día recorren lo mismo. Una página dejada por la mitad sigue en el
renglón donde quedó.

## Una página (`zoo/practicePath.ts`)

De 2 a 6 renglones: letras de antes, letras juntas (`ma`, `um`, `gui`), un recreo (un juego de los
rescates que el chico ya hizo, distinto cada vez) y palabras o frases cortas. Al terminar se gana
una figurita (`zoo/stickers.ts`); el álbum está en la libreta.

- **Qué trae** lo decide un calendario de repaso igual para todos y sin fin: cada cosa vuelve a las
  1, 2, 4, 7, 12, 20, 32 y 50 páginas. Nada usa una letra que la historia todavía no mostró.
- **Con cuánta ayuda** lo decide lo que ese chico hizo (`stepFor`): calco, punteado, copia y recién
  después memoria. Cada letra pasa 3, 3 y 4 veces por los tres primeros; una sílaba, palabra o frase,
  2, 2 y 3. Con 92 o más de precisión alcanza con una vez menos; con menos de 70 se queda en ese
  escalón, hasta 5 veces (nunca traba). Si de memoria no salió, el modelo vuelve.

Contenido (`levels/curriculum.ts`): 27 letras, unas 140 sílabas, unas 170 palabras y unas 100 frases.
Son más de 1.500 niveles; ninguno se arma hasta que se juega (`levels/practice.ts`,
`cuaderno-<paso>-<texto>`). En los ids, á é í ó ú ñ son A E I O U N y el espacio es `-`.

## Cuánto dura

Medido con chicos simulados que juegan 60 horas seguidas del camino real. El tiempo por renglón es
una estimación a partir del largo del trazo, no una medición con chicos, y no cuenta distracciones.

| Chico simulado | Termina el abecedario | Minutos por página | Lo que ya escribe de memoria a las 50 h |
|---|---|---|---|
| Rápido | 10 h | 2,4 | casi todo (99 %) |
| Medio | 13 h | 3,4 | 6 de cada 10 (63 %) |
| Lento | 19 h | 4,9 | 3 de cada 10 (30 %) |

A una hora por semana, el abecedario ocupa entre dos meses y medio y cinco meses, y el resto del año
son palabras y frases. El chico rápido llega a escribir casi todo de memoria cerca de las 40 h; desde
ahí las páginas siguen, pero son repaso.

## Lo que se guarda

Un registro más, `cuaderno`: `approvals` son las páginas terminadas, `attempts` los renglones y
`streakPass` el renglón de la página abierta. Se une y sincroniza como cualquier nivel.

Quien ya venía jugando no retrocede: el nivel más avanzado de la historia que tenga hecho cuenta como
las páginas que van antes (`pagesDone`), y el punteado que se sumó a la segunda letra de cada sentada
se da por hecho si ya la había copiado (`game/migrateDottedSteps.ts`).

La palabra calcada en una página usa `cuaderno-calco-<palabra>`, nunca `palabra-<x>`: con el id de la
historia, practicarla la tacharía de la historia antes de tiempo.
