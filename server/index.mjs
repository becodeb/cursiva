// Entry point. Configuration is environment only:
//   PORT        listen port (default 80, the port the previous nginx image used)
//   DATA_DIR    where snapshots live (default /data, a compose volume)
//   STATIC_DIR  the built client (default ../client/dist)
//   MAX_KEYS    most keys stored (default 20000)
//   REVIEW_TOKEN  enables GET /api/log (Bearer token); unset means the log cannot be read over HTTP
//   TRUST_PROXY set to 0 when no reverse proxy sits in front
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'
import { createApp } from './app.mjs'

const port = Number(process.env.PORT ?? 80)
const staticDir = resolve(process.env.STATIC_DIR ?? fileURLToPath(new URL('../client/dist', import.meta.url)))
const dataDir = resolve(process.env.DATA_DIR ?? '/data')

const server = await createApp({
  staticDir,
  dataDir,
  maxKeys: Number(process.env.MAX_KEYS ?? 20000),
  trustProxy: process.env.TRUST_PROXY !== '0',
})

server.listen(port, '0.0.0.0', () => {
  console.log(`cursiva listening on :${port} (static ${staticDir}, data ${dataDir})`)
})

for (const signal of ['SIGTERM', 'SIGINT']) {
  process.on(signal, () => {
    server.close(() => process.exit(0))
    setTimeout(() => process.exit(0), 5000).unref()
  })
}
