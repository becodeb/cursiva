# 33. El recorrido para quien revisa

Pedido de Becode (2026-12-27): que la psicopedagoga pueda ver la app sin jugarla entera, y que vaya
dejando comentarios.

## Los dos links

- `/?recorrido=<código>`: el recorrido. Es para quien revisa.
- `/?recorrido=<código>&comentarios`: todo lo que se escribió con ese código. Es para quien lee.

El código lo inventa quien manda el link: de 12 a 40 letras minúsculas, números y guiones. **Es la
llave**: cualquiera que lo tenga puede leer y escribir en ese recorrido, así que tiene que llevar una
parte al azar. No va en el repositorio. Un código distinto por persona separa los comentarios.

No hace falta `?docente=pulpito`, elegir un perfil ni configurar nada en el servidor.

## Cómo funciona

- Son 19 paradas (`client/src/tour/stops.ts`), en el orden en que las encuentra un chico. Cada una
  tiene su explicación, una pregunta para quien revisa y cuánto se salteó.
- La parada es el juego de verdad, dentro de un marco (`/?parada=<id>`), con el progreso que un chico
  tendría ahí. Al terminar esa sola cosa, se pregunta qué le pareció. **Siguiente** pasa sin terminarla.
- Juega un chico que solo existe en memoria: no toca los perfiles ni el progreso del dispositivo. En
  el registro de actividad (`docs/29`) aparece con `childId: recorrido`.
- Quien revisa puede cortar y seguir después en el mismo navegador.

## Los comentarios

Cada uno lleva la parada, una opinión rápida (está bien, le ajustaría algo, lo cambiaría), el texto,
el nivel y los intentos hechos (los últimos 5 como mucho). Se guardan primero en el dispositivo y se
mandan enseguida; sin conexión, se mandan solos más tarde.

- `POST /api/recorrido/<código>`: guarda uno. Repetirlo no lo duplica.
- `GET /api/recorrido/<código>`: `{ "comments": [ ... ] }`.

El servidor los escribe en `DATA_DIR/recorridos/<código>.jsonl`, hasta 200 recorridos y 500
comentarios en cada uno.

## Agregar o cambiar una parada

Una fila más en `TOUR_STOPS`. `before` es el nivel que el chico está por jugar; de ahí sale todo su
progreso. El `id` queda guardado en los comentarios: no se renombra. `e2e/tour.spec.ts` recorre todas.
