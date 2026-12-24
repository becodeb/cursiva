# Registro de actividad y comentarios

Desde 2026-12-17 la app registra lo que hace cada chico y deja a la psicopedagoga comentar en cualquier pantalla.
Sirve para que cada comentario tenga contexto y para evaluar el uso real más adelante.

## Qué se registra

Para todos los chicos, no solo en modo docente. Los perfiles ya son anónimos (animal y color, sin nombres).
Cada evento lleva `kind`, `at` (hora ISO), `sessionId` (uno por apertura de la app), `childId` (el id del perfil
anónimo, o `null`), `teacher` (si el modo docente estaba activo) y `data` con el detalle.

| `kind` | Cuándo | Datos principales |
| --- | --- | --- |
| `session-start` | al abrir la app | `device`: tamaño de pantalla, orientación, entrada táctil o mouse, user agent corto |
| `screen` | al cambiar de pantalla | `screen` (`profiles-pick`, `map`, `prologue`, `level-map`, `intro`, `level`, `morph`, `notebook`, `deduction`, `closing`, `workbench`), `levelId` o `caseId` |
| `level-start` | al abrir un nivel | `levelId`, `guide` (banda de guía), `letter` |
| `attempt` | cada vez que se suelta el dedo con un resultado | `approved`, `failedPillar`, `accuracy`, `fluency`, `directionOk`, `wrongDirection`, `extraLifts`, `backAndForth`, `durationMs`, `spineRejection`, `strokes` (hasta 120 puntos enteros `[x, y]`) y `viewBox` (`w`, `h`) para volver a dibujarlo |
| `skip` | salto de nivel (dev) o "seguir" que ofrece la ayuda | `levelId`, `reason` (`dev-skip`, `help-continue`) |
| `reset` | el recorrido vuelve al inicio | `levelId`, `reason` (`obstacle`, `reset-on-contact`) |
| `off-path` | el dedo sale del camino (no siempre reinicia) | `levelId` |
| `help-shown` | aparece una ayuda | `levelId`, `help`, `fails` |
| `deduction-pick` | el chico elige un animal | `caseId`, `picked`, `correct` |
| `map-tap` | toca un sector del mapa | `sector`, `isNextStop`, `opens` |
| `level-complete` | un intento aprobado | `levelId`, `approvals`, `attempts` |
| `error` | algo se rompió: una pantalla, un script o una promesa sin atender (cada error distinto una vez, hasta 10 por sesión) | `source` (`render`, `window`, `promise`), `message`, `stack`, y dónde estaba: `screen`, `levelId`, `caseId` |
| `comment` | comentario de la docente | ver abajo |

Los puntos de un trazo van en el sistema de coordenadas del nivel (alto 600, ancho `viewBox.w`).

## Cómo viaja

El cliente guarda los eventos en una cola en `localStorage` (hasta 2000 eventos o unos 1,5 MB; descarta los más
viejos) y los manda a `POST /api/log` cada 10 segundos y cuando la pestaña se oculta. Si no hay servidor o falla
la red, la cola espera y reintenta con espera creciente. Nada de esto frena ni rompe el juego.

## Endpoints

- `POST /api/log`: cuerpo `{ "events": [ ... ] }`, hasta 500 eventos y 256 KB por pedido. Cada evento debe ser un
  objeto con `kind` (minúsculas, números y guiones). Responde `{ "ok": true, "stored": n }`. Tiene su propio límite
  de pedidos por dirección (60 por minuto), separado del de progreso. El servidor agrega `receivedAt` y escribe una
  línea JSON por evento en `DATA_DIR/log/AAAA-MM-DD.jsonl` (el día es el de recepción, en UTC).
- `GET /api/log?day=AAAA-MM-DD[&kind=comment]`: devuelve `{ "day", "events": [ ... ] }`. Solo funciona si el
  servidor tiene la variable de entorno `REVIEW_TOKEN` y el pedido trae `Authorization: Bearer <token>` o
  `?token=<token>`. Sin la variable, o con un token incorrecto, responde 404 como si la ruta no existiera.

Para leer los comentarios de un día:

```
curl -s -H "Authorization: Bearer $REVIEW_TOKEN" \
  "https://<sitio>/api/log?day=2026-12-18&kind=comment"
```

Para bajar el registro entero del día y mirarlo con `jq`:

```
curl -s -H "Authorization: Bearer $REVIEW_TOKEN" "https://<sitio>/api/log?day=2026-12-18" | jq '.events[] | select(.kind=="attempt")'
```

Los archivos también se pueden leer directo en el volumen de datos (`/data/log/`).

`REVIEW_TOKEN` se define en el entorno del contenedor (por ejemplo en Coolify). Conviene un valor largo y al azar.

## Botón de comentarios (solo modo docente)

Con el modo docente activo (`?docente=pulpito`, ver `docs/28_MODO_DOCENTE.md`) aparece el botón "Comentar" abajo a
la derecha, en todas las pantallas. Los chicos no lo ven: el componente no se dibuja si el modo docente está
apagado, así que tampoco sale en capturas de modo niño.

Al tocarlo se abre un cuadro con "¿Qué notaste en esta parte?", un campo de texto grande, **Enviar** y **Cancelar**.
Mientras está abierto, los toques no llegan al lienzo de trazado. Al enviar se guarda un evento `comment` con:

- `text`: lo escrito (hasta 4000 caracteres);
- `screen`, `levelId`, `caseId`, `adventure`, `sector`: dónde estaba;
- `lastAttempts`: resumen de los últimos 5 intentos en ese nivel (sin el trazo; el trazo está en los eventos
  `attempt` de la misma sesión).

Y se muestra "¡Gracias! Comentario guardado." Si no hay conexión, el comentario queda en la cola y se manda después.
