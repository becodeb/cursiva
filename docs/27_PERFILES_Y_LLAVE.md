# Perfiles en el dispositivo y llave de dibujos

Para docentes y para quien mantiene el juego. Explica cómo varios chicos comparten una tablet y cómo un chico sigue jugando en otro dispositivo.

## Qué ve el chico

1. **Al abrir el juego aparece siempre la pantalla "¿Quién va a jugar?"**, con la voz de la narradora. Cada chico que ya jugó tiene una tarjeta grande con su animal y su color: un toque y sigue donde estaba. Esa pantalla hace de botón de "continuar".
2. **La tarjeta con el "+"** crea un perfil nuevo: el chico elige un animal entre 16 y un color entre 8, y toca la tilde. No se pide ni se guarda ningún nombre.
3. **Volver al selector desde el juego.** En el mapa, arriba a la derecha junto al botón de sonido, hay un botoncito de papel con la cara del animal del chico que está jugando. Un toque vuelve al selector para el siguiente chico de la tablet (recarga el juego; el progreso ya está guardado). No aparece en los enlaces de revisión (`?nivel=`, `?dev`), que no usan perfil.
4. **La tarjeta con la llave** sirve para entrar desde otro dispositivo (ver más abajo).

El prólogo (la presentación del Pulpito) se muestra una sola vez por chico: se marca como visto al terminarlo o al tocar "Ir al mapa", y la marca vive en el perfil (se borra con él). Los chicos que ya tenían niveles guardados no lo ven nunca.

Los chicos que ya tenían progreso antes de que existieran los perfiles no pierden nada: la primera vez, todo el progreso anónimo del navegador pasa solo a un primer perfil. Las copias viejas se dejan donde estaban.

## La zona para adultos

Un candado chico, abajo a la izquierda, **solo en el selector** (no dentro del juego: ahí tapaba árboles y al Pulpito). **Se abre manteniéndolo apretado unos dos segundos**, así que un toque suelto de un chico no hace nada. Ahí un adulto puede:

- ver la **llave** de cada perfil (cinco dibujos de animales, en orden);
- ver si el servidor ya tiene una copia ("Copia en el servidor: sí");
- **borrar un perfil** (con una confirmación). Se borra todo el progreso de ese perfil en ese dispositivo. La copia del servidor no se borra: con la llave se puede recuperar;

## La llave de dibujos

Cada perfil tiene una llave de **5 animales elegidos entre los 16 que el juego ya dibuja**. La genera el dispositivo al crear el perfil. Para seguir en otro dispositivo, el chico (o la docente) toca la tarjeta de la llave y toca los cinco animales en orden: el dispositivo recibe ese perfil con su progreso, su animal y su color.

- Si la llave no existe, los cinco casilleros se sacuden, aparece el Pulpito encogido de hombros con un signo de pregunta y la voz dice "No encontré esa llave. Probá de nuevo."; los casilleros se vacían para empezar otra vez. No hay ningún cartel de error con texto.
- Si no hay conexión con el servidor, aparece una nube tachada (sin sacudida: no es culpa del chico) y la voz dice "Ahora no me puedo conectar. Probá más tarde." Con la voz silenciada, igual se ve el dibujo.
- Hay unas 1.000.000 de llaves posibles. Es una protección pensada para un salón de clase, no una contraseña: por eso el servidor **solo guarda datos anónimos**.
- Si dos chicos sortean la misma llave, el segundo recibe una llave nueva automáticamente (nunca se mezclan los progresos).

## Qué guarda el servidor

Por cada llave, **un único archivo JSON anónimo** con el progreso: por nivel, las mejores notas, intentos y aprobaciones; los trazos del chico en el cuaderno (puntos sobre una hoja, no imágenes de nadie); el aspecto de Pulpito; y el animal y color elegidos. **Nunca** se guarda un nombre, un mail, una foto ni nada que identifique a una persona. El servidor no sabe de quién es cada llave.

Al combinar dos copias nunca se pierde nada: de cada nivel se queda con las mejores notas y el mayor número de aprobaciones; los regalos ganados se suman; de los recuerdos del cuaderno se queda el más nuevo. Es seguro sincronizar muchas veces.

## Sin servidor, el juego funciona igual

La sincronización es de mejor esfuerzo: se intenta al entrar, un rato después de cada progreso y al cerrar la pestaña. Si falla, no pasa nada: el progreso queda guardado en el dispositivo y se vuelve a intentar la próxima vez. El chico nunca espera al servidor ni ve un error.

## Para quien mantiene el juego

- Código: `client/src/profiles/` (registro de perfiles, almacenamiento con prefijo por perfil, combinación `merge.ts`, sincronización `sync.ts`) y `server/` (Node 22 sin dependencias).
- Todo lo que se guarda por chico pasa por `profiles/active.ts` (`activeStorageOrNull()`); las únicas claves por dispositivo son el silencio de la voz y el modo de prueba.
- Los enlaces `?nivel=` y `?dev` saltean el selector y usan las claves viejas del dispositivo (son para revisión, no para chicos).
- Servidor: variables `PORT` (80), `DATA_DIR` (`/data`), `STATIC_DIR`, `MAX_KEYS` (20000), `TRUST_PROXY`. Tests: `npm run test:server`. Para probar en local: `npm run build && PORT=8787 DATA_DIR=/tmp/cursiva-data npm start`, y en otra terminal `npm run dev` (Vite reenvía `/api` al puerto 8787, configurable con `CURSIVA_API`).
- Despliegue: ver `docs/06_GUIA_DESPLIEGUE_DOCKER.md`. Hace falta el volumen `cursiva-data`; sin él, las copias se pierden al recrear el contenedor (cada dispositivo conserva la suya).
