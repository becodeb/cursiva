# Despliegue con Docker

## 1. Arquitectura de servicios

El juego sigue funcionando sin servidor: el progreso vive en `localStorage` de cada dispositivo. Desde los perfiles y la llave de dibujos (`docs/27_PERFILES_Y_LLAVE.md`) el mismo contenedor sirve además una API mínima, `/api`, que guarda copias anónimas del progreso para seguir en otro dispositivo. Sigue siendo un solo servicio.

```
┌──────────────────────────────────────┐
│  cursiva  (node:22-alpine)           │
│  build multi-stage:                  │
│    node:22-alpine → vite build       │
│    node server/index.mjs → sirve     │
│      client/dist y /api              │
│  puerto 80 (sin publicar en host)    │
│  volumen cursiva-data → /data        │
└──────────────────────────────────────┘
```

## 2. Archivos

- `Dockerfile` — build multi-stage. Las imágenes base son multi-arch porque el host de despliegue es ARM64.
- `server/` — el servidor Node sin dependencias: fallback SPA, assets con hash cacheados un año, `index.html`, `sw.js` y `manifest.webmanifest` sin caché, brotli o gzip, respuestas 304, y `/api/progress/:llave` y `/api/health`. Reemplaza al nginx anterior (escucha en el mismo puerto 80). Tests: `npm run test:server`.
- `client/public/sw.js` — el service worker. El build le escribe adentro la versión (`client/scripts/precacheManifest.mjs`): sin ese cambio de bytes el navegador no lo vuelve a instalar y las tabletas se quedan con los archivos viejos. Al actualizar, copia de la caché anterior lo que no cambió y baja solo lo nuevo.
- `docker-compose.yml` — un servicio, con el volumen `cursiva-data` montado en `/data` (las copias del progreso) y un healthcheck sobre `/api/health`, sin puertos publicados en el host: el despliegue real corre
  en Coolify, que enruta a través de su propia red/proxy (Traefik) sin necesidad de mapear puertos.
- `.dockerignore` — deja afuera `node_modules`, `dist`, `.git`, `docs` y `openspec`.

## 3. Uso

```bash
# levantar (reconstruye si cambió el código)
docker compose up -d --build

# ver logs
docker compose logs -f cursiva

# bajar
docker compose down
```

Para probar localmente antes de subir a Coolify, publicá el puerto a mano sin tocar el compose:

```bash
docker compose run --rm --service-ports -p 5190:80 cursiva
```

> **Trampa conocida:** al cambiar de rama, `--build` no es opcional. Sin él, compose reusa la imagen vieja y vas a estar probando código que ya no existe.

## 4. Desarrollo sin Docker

```bash
npm install
npm run dev     # Vite en :5173
npm test        # Vitest
npm run build   # tsc --noEmit && vite build
```

Para probar en una tablet de la LAN durante el desarrollo: `npm run dev -- --host`.
