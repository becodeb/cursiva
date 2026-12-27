# Modo docente

Los links de desarrollo (`?dev` y `?nivel=`) no funcionan para los chicos en la versión publicada.
Un docente los activa una sola vez por dispositivo.

## Activar y desactivar

- Abrir `https://<sitio>/?docente=pulpito`. La app guarda la marca `cursiva.teacher.v1` en el
  navegador y saca `docente` de la dirección.
- Abrir `?docente=off` para apagarlo.

## Qué cambia una vez activado

Con la marca puesta, vuelven a funcionar los links de siempre:

- `?dev`: botón "Reiniciar progreso (dev)", mapa clásico (`?nivel=mapa`) y "modo letras (viejo)".
- `?nivel=<id>` y `?nivel=deduccion*`: abren cualquier nivel sin pasar por el cuento.

Sin la marca, `?dev` y `?nivel=` se ignoran y el chico entra al juego normal. En `npm run dev`
todo funciona como siempre, sin marca.

La marca vive en el navegador de ese dispositivo: no se comparte y no viaja con el progreso.
Los flags `?debug=...` de capturas no cambian.

Para que alguien revise la app sin jugarla entera, está el recorrido (`docs/33_RECORRIDO_PARA_REVISAR.md`).

En este modo también aparece el botón de comentarios; el registro de actividad y cómo leerlo están en `docs/29_REGISTRO_Y_COMENTARIOS.md`.
