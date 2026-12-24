# Visión y Fundamentos Neuropedagógicos

## 1. Problema educativo

En primaria (1º a 5º grado) la enseñanza sistemática de la grafía cursiva quedó relegada. El resultado se ve en ciclos superiores: chicos que no leen el pizarrón, que "dibujan" la cursiva como figuras aisladas —levantando el lápiz, invirtiendo el sentido del giro, cortando el trazo donde debería haber enlace— y que por eso escriben lento, con fatiga muscular y letra ilegible.

El error de diseño de casi todas las apps de caligrafía es empezar por la letra. **La letra es el final del camino, no el principio.** Antes de la letra hay control tónico, inhibición motriz, direccionalidad y ritmo. Si eso no está automatizado, trazar una `a` es una tarea de carga cognitiva alta que el chico resuelve copiando la forma, no incorporando el movimiento.

## 2. Propósito

Una app web táctil que construye la **memoria motora del trazo cursivo** de forma graduada, empezando por la motricidad pura y terminando en la palabra escrita de corrido, con transferencia directa al papel.

## 3. Público objetivo

- **Núcleo:** chicos de 5 a 7 años (sala de 5, 1º y 2º grado), que van de la grafía a la cursiva. Muchos todavía no leen: toda consigna se oye y se muestra, nunca se escribe sola.
- **Extensión:** 3º a 5º grado como remediación para chicos con grafía trabada.

La app **no** pide un test de nivel. La progresión por fases hace que un chico de 5º que arranca desde cero pase rápido las fases 1–2 y un chico de 1º las recorra completas.

## 4. Principio rector: fases neurocognitivas, no abecedario

El aprendizaje se organiza en cinco fases. Cada fase entrena un proceso distinto y **no se puede saltear**, porque cada una es prerrequisito motor de la siguiente.

```
Fase 1            Fase 2             Fase 3          Fase 4         Fase 5
Control       →   Patrón         →   Grafema     →   Enlace     →   Palabra
visomotor         continuo           aislado         (ligadura)     y fluidez

inhibición        ritmo              grafo-memoria   anticipación   automatización
precisión         direccionalidad    forma+sentido   empalme        velocidad
```

**Nomenclatura narrativa (`docs/11`).** La directiva de El Pulpito Detective nombra esta
misma progresión con siete **Niveles**, y el calce con las cinco fases de arriba no es
uno a uno: la Fase 1 se abre en Nivel 1 (exploración) y Nivel 2 (laberintos, rastros y
casos); la Fase 2 se abre en Nivel 3 (agua y medusa) y Nivel 4 (montañas y ovejas); las
Fases 3, 4 y 5 son, cada una, Nivel 5, Nivel 6 y Nivel 7. Nada de esto renumera el código:
`Phase` sigue siendo `1 | 2 | 3 | 4 | 5` (`levels/types.ts:8`), y toda regla que hoy lee un
número de fase — el retiro de la guía (§3.1 de `docs/03`), la superficie `blank`/`ruled` —
sigue leyendo exactamente el mismo número. **Nivel** es el nombre con el que la historia
agrupa ese contenido; **Fase** es lo que el motor todavía distingue en el código. Los
encabezados de abajo llevan los dos.

### Fase 1 — Control visomotor e inhibición (Nivel 1 · Exploración y descubrimiento / Nivel 2 · Laberintos, rastros y casos)
**Qué entrena:** coordinación ojo-mano, control tónico, inhibición motriz, percepción figura-fondo.
**Mecánica:** un garabato libre de calentamiento, y después senderos y laberintos. El dedo recorre un canal desde el inicio hasta la meta sin tocar los bordes. Rectos, con ángulos, con curvas amplias, con bucles.
**Sin letras.** La forma no significa nada todavía; lo único que importa es que el dedo obedezca al ojo.

**Toda la hoja, y en blanco.** La Fase 1 **no se dibuja sobre el renglón**: la hoja está vacía, sin pauta. Por dos razones, y las dos son de esta misma página. Primera: los renglones no significan nada hasta la Fase 3, donde la zona *es* la lección; antes de eso son decoración que el chico tiene que filtrar, exactamente lo que prohíbe el principio de carga cognitiva controlada (§5). Segunda, y más importante: una banda de escritura mide 120 unidades de alto, y un recorrido encerrado ahí entrena solamente la yema del dedo. Lo que la Fase 1 tiene que construir es el control de **brazo y muñeca** del que después dependen las letras, y eso pide movimiento **grande**: los caminos cruzan la hoja entera, a escalas, posiciones y orientaciones variadas. El renglón aparece cuando hay algo que apoyar en él.

**Empieza sin ninguna consigna.** El primer nivel de todos no tiene camino: el chico dibuja lo que quiera, grande y donde quiera. No se evalúa la forma sino cuánta hoja alcanzó a recorrer. Es el calentamiento del brazo antes de que nada le pida quedarse adentro de algo.

**Los tres recintos del Nivel 1, y por qué el tercero es el estanque.** El Nivel 1 repite la misma lógica —limpiar para descubrir que el animal no está— en tres sectores del zoológico. Los dos primeros los fija la directiva: la pecera empañada de los **peces** y la arena del sector de las **tortugas**. El tercero lo deja abierto ("otro recinto") y se decidió que sea **el estanque de los patos**. No es una elección de decorado: el Nivel 2 abre con el caso del pato, y que el chico haya estado parado en el estanque vacío justo antes es lo que convierte el primer rastro en una consecuencia y no en un ejercicio nuevo. La acción motora del tercer recinto tiene que ser distinta de las otras dos —retirar hojas de la superficie del agua, no empañar ni barrer—, que es lo que la directiva pide para que los tres no sean el mismo desafío tres veces.

**Cada recinto lleva su cartel, y el cartel lleva imagen y palabra.** `PECES`, `TORTUGAS`, `PATOS`. La palabra nunca va sola: siempre acompaña al dibujo del animal, y el chico puede resolver el nivel entero sin leerla. Es exposición incidental a la lengua escrita, no un requisito de lectura. La regla está escrita en `docs/09` §8 y la hace cumplir `client/src/detective/captionAudit.ts`.

**Dos mecánicas hacen el trabajo pesado de esta fase**, y cada una entrena una mitad distinta de lo que la fase nombra:

*Esperar el hueco (inhibición).* En un nivel del sendero hay dos pelotas que cruzan el camino de arriba abajo, cada una con su propio vaivén. Hay que acercarse, **frenar**, mirar cómo va la pelota y salir cuando se abre el hueco. Es la tarea de inhibición motriz más limpia que la fase puede ofrecer: una esquina solo pide doblar, mientras que una pelota que va y viene pide **quedarse quieto a propósito**, que es lo difícil y lo que después transfiere. Las dos pelotas laten con ritmos distintos justamente para que no se puedan resolver con un solo ritmo aprendido: hay que leer cada una. El camino en ese nivel es un arco amplio y sin esquinas, porque la dificultad tiene que estar en el **tiempo** y no en la forma.

*Llevar a alguien (precisión).* En dos niveles un personaje viaja en la yema del dedo y hay que cruzarlo de un lado al otro **sin tocar los bordes**; si toca, la vuelta empieza de nuevo desde el principio. Es la misma exigencia motora de siempre envuelta en una intención que un chico de seis años ya tiene, y es lo que convierte la precisión en algo que importa **momento a momento** y no solo al final del trazo. Por eso esos dos niveles llevan los canales más angostos de la fase: si las paredes no molestaran de verdad, la regla sería una regla que el chico nunca conoce. El primero es ancho y de camino casi recto —la regla es nueva, la forma tiene que hacerse a un lado—; el segundo es más largo, se **angosta** sobre la marcha y suma un medio giro, para que la exactitud haya que sostenerla y no solo encontrarla.

Volver al inicio **no es un castigo**: no hay puntaje en contra, ni marca roja, ni sonido de fracaso. La vuelta simplemente empieza de nuevo. El principio de feedback no punitivo (§5) prohíbe el reto, no la consecuencia.

**El orden de la fase sube una exigencia por vez:** garabato libre → movimiento grueso → esperar el hueco → escolta ancha → escolta angosta y larga → curvas amplias de muñeca → el caracol. La inhibición va antes que la precisión a propósito: pedir puntería y quietud en la misma pantalla serían dos lecciones a la vez, que es exactamente lo que el principio de carga cognitiva controlada evita.

### Fase 2 — Patrón motor continuo, pre-cursiva (Nivel 3 · Agua, medusa y movimientos en U / Nivel 4 · Montañas y ovejas)
**Qué entrena:** planificación motora, ritmo, direccionalidad izquierda→derecha, inhibición del levantamiento del dedo.
**Mecánica:** patrones repetidos de corrido —guirnaldas (`uuuu`), bucles altos (`llll`), colinas (`mmmm`), crestas, espirales— trazados **sin levantar el dedo**.
Acá aparece por primera vez la regla que define la cursiva: *no se levanta el dedo*.

### Fase 3 — Grafema aislado (Nivel 5 · Grafema aislado)
**Qué entrena:** memoria motora de largo plazo, integración forma-sentido, uso de las tres zonas del renglón.
**Mecánica:** trazado de la letra respetando punto de inicio, dirección del giro y altura en la pauta.
**Agrupamiento por familia de movimiento, no alfabético:** la `a` se enseña con la `c`, `d`, `g`, `o`, `q` porque comparten el mismo giro antihorario.
**En el recorrido:** cada capítulo de letras sigue a la familia de animales que ya entrenó ese gesto, y se escribe en la libreta del detective (`docs/25` §9).

### Fase 4 — Enlace y ligadura (Nivel 6 · Enlace y ligadura)
**Qué entrena:** anticipación espacial, empalme, memoria de trabajo secuencial. **Es el núcleo de la cursiva.**
**Mecánica:** dos o tres letras en un solo movimiento continuo. El enlace no es un adorno: es lo que convierte letras dibujadas en escritura.

### Fase 5 — Palabra y automatización (Nivel 7 · Palabra y automatización)
**Qué entrena:** automatización motora, velocidad, ortografía motora.
**Mecánica:** palabra completa de corrido, con retiro progresivo de la guía visual para forzar la recuperación de la representación motora interna.

## 5. Los cinco principios de diseño

| Principio | Cómo se aplica en la interfaz |
| :--- | :--- |
| **Carga cognitiva controlada** | La pantalla de trazado está vacía. Sin fondos animados, sin personajes moviéndose, sin música mientras el chico traza. La decoración vive fuera del renglón. |
| **Feedback inmediato y no punitivo** | Nunca una cruz roja. Salirse del camino apaga la luz / atenúa el trazo, no lo marca como error. El chico corrige mientras traza, no después. |
| **Tolerancia graduada y adaptativa** | El canal empieza ancho y se estrecha con el dominio. Tras 3 intentos fallidos el canal se ensancha solo: la app **nunca bloquea**. |
| **Repetición variada** | El mismo patrón motor aparece en mecánicas distintas (sendero, patrón, letra) para generalizar el movimiento en vez de memorizar una pantalla. |
| **Medir el proceso, no el producto** | No se evalúa el dibujo final sino *cómo* se hizo: orden, sentido, continuidad y ritmo. Un trazo con la forma correcta hecho al revés es un error. |

## 6. Qué se mide (tres ejes, no una nota)

Una sola nota promedio esconde el problema. La app mide y muestra tres cosas por separado, porque cada una señala un proceso neurocognitivo distinto y una intervención docente distinta:

1. **Precisión** — ¿se mantuvo dentro del camino? *(control visomotor)*
2. **Sentido** — ¿pasó por los puntos en el orden correcto, sin invertir el giro? *(planificación motora)*
3. **Fluidez** — ¿fue un movimiento continuo y parejo, o fue a tirones y levantando el dedo? *(automatización)*

Un chico con precisión alta y fluidez baja está *dibujando* la letra. Ese es exactamente el problema que la app existe para detectar y corregir.

## 7. Anatomía del renglón de tres zonas

El lienzo replica la pauta caligráfica real, en un espacio virtual fijo de `1000 × 600`:

- **Zona alta** (y 180–300): astas ascendentes — `b d f h k l t`
- **Zona media** (y 300–420): cuerpo de la letra — `a c e i m n o r s u v w x`
- **Zona baja** (y 420–540): colas descendentes — `f g j p q y z`

## 8. Familias de movimiento (Nivel 5 en adelante, Fase 3 en el código)

| Familia | Movimiento | Letras |
| :--- | :--- | :--- |
| **Ola** | giro antihorario cerrado | `c a d g q o` |
| **Rulo** | bucle ascendente / descendente | `e l b h k f` |
| **Cima** | puente con gancho | `i u t j y` |
| **Colina** | arcos apoyados en la base | `m n v w` |
| **Enlazada** | trazo con nudo o quiebre | `r s p z x` |

Las familias determinan el **orden de enseñanza dentro de la Fase 3**, no un mundo temático separado.
