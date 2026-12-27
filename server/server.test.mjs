import { after, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { gunzipSync } from 'node:zlib'
import { pickEncoding } from './static.mjs'
import { createApp } from './app.mjs'
import { TourStore } from './tourStore.mjs'

let root, staticDir, dataDir, server, base

async function start(options = {}) {
  const app = await createApp({ staticDir, dataDir, ...options })
  await new Promise((resolve) => app.listen(0, '127.0.0.1', resolve))
  return { app, url: `http://127.0.0.1:${app.address().port}` }
}

before(async () => {
  root = await mkdtemp(join(tmpdir(), 'cursiva-server-'))
  staticDir = join(root, 'dist')
  dataDir = join(root, 'data')
  await mkdir(join(staticDir, 'assets'), { recursive: true })
  await writeFile(join(staticDir, 'index.html'), '<!doctype html><title>cursiva</title>' + 'x'.repeat(800))
  await writeFile(join(staticDir, 'sw.js'), 'self.skip = 1')
  await writeFile(join(staticDir, 'manifest.webmanifest'), '{"name":"cursiva"}')
  await writeFile(join(staticDir, 'assets', 'app-abc123.js'), 'console.log(1)')
  await writeFile(join(staticDir, 'assets', 'font.woff2'), 'w')
  await writeFile(join(staticDir, 'assets', 'pic.webp'), 'w')
  await writeFile(join(staticDir, 'assets', 'pic.svg'), '<svg/>')
  await writeFile(join(root, 'secret.txt'), 'top secret')
  ;({ app: server, url: base } = await start())
})

after(async () => {
  await new Promise((resolve) => server.close(resolve))
  await rm(root, { recursive: true, force: true })
})

describe('static files', () => {
  it('serves the shell with no-cache, and unknown routes fall back to it', async () => {
    for (const path of ['/', '/index.html', '/some/route', '/mapa']) {
      const res = await fetch(base + path)
      assert.equal(res.status, 200, path)
      assert.match(await res.text(), /<title>cursiva/)
      assert.equal(res.headers.get('cache-control'), 'no-cache', path)
      assert.match(res.headers.get('content-type'), /text\/html/)
    }
  })
  it('never lets the service worker or manifest be cached', async () => {
    for (const path of ['/sw.js', '/manifest.webmanifest']) {
      const res = await fetch(base + path)
      assert.equal(res.headers.get('cache-control'), 'no-cache', path)
    }
    assert.match((await fetch(base + '/manifest.webmanifest')).headers.get('content-type'), /application\/manifest\+json/)
  })
  it('serves hashed assets as immutable with the right MIME types', async () => {
    const expected = { 'app-abc123.js': /javascript/, 'font.woff2': /font\/woff2/, 'pic.webp': /image\/webp/, 'pic.svg': /image\/svg\+xml/ }
    for (const [file, type] of Object.entries(expected)) {
      const res = await fetch(`${base}/assets/${file}`)
      assert.equal(res.status, 200, file)
      assert.equal(res.headers.get('cache-control'), 'public, max-age=31536000, immutable', file)
      assert.match(res.headers.get('content-type'), type, file)
    }
  })
  it('answers a missing asset with 404, not with the shell', async () => {
    const res = await fetch(`${base}/assets/gone-123.js`)
    assert.equal(res.status, 404)
    assert.doesNotMatch(await res.text(), /<title>/)
  })
  it('gzips big text when the client accepts it', async () => {
    const res = await fetch(base + '/index.html', { headers: { 'accept-encoding': 'gzip' } })
    // fetch decodes transparently; check against the raw bytes through http instead
    assert.equal(res.status, 200)
    const raw = await new Promise((resolve, reject) => {
      import('node:http').then(({ get }) => {
        get(base + '/index.html', { headers: { 'accept-encoding': 'gzip' } }, (r) => {
          const chunks = []
          r.on('data', (c) => chunks.push(c))
          r.on('end', () => resolve({ encoding: r.headers['content-encoding'], body: Buffer.concat(chunks) }))
        }).on('error', reject)
      })
    })
    assert.equal(raw.encoding, 'gzip')
    assert.match(gunzipSync(raw.body).toString(), /<title>cursiva/)
  })
  it('prefers brotli, and respects a client that refuses an encoding', () => {
    assert.equal(pickEncoding('gzip, deflate, br'), 'br')
    assert.equal(pickEncoding('gzip;q=1.0, br;q=0'), 'gzip')
    assert.equal(pickEncoding('identity'), null)
    assert.equal(pickEncoding(undefined), null)
  })
  it('answers brotli that decodes to the same page', async () => {
    const res = await fetch(base + '/index.html', { headers: { 'accept-encoding': 'br' } })
    assert.equal(res.headers.get('content-encoding'), 'br')
    assert.match(await res.text(), /<title>cursiva/)
  })
  it('answers 304 to a browser that already holds the current file', async () => {
    const first = await fetch(base + '/index.html')
    const etag = first.headers.get('etag')
    const modified = first.headers.get('last-modified')
    await first.text()
    const status = async (headers) => {
      const res = await fetch(base + '/index.html', { headers, cache: 'no-store' })
      const text = await res.text()
      if (res.status === 304) assert.equal(text, '')
      return res.status
    }
    assert.equal(await status({ 'if-none-match': etag }), 304)
    assert.equal(await status({ 'if-modified-since': modified }), 304)
    assert.equal(await status({ 'if-none-match': 'W/"old"', 'if-modified-since': modified }), 200)
    assert.equal(await status({ 'if-modified-since': 'Thu, 01 Jan 2015 00:00:00 GMT' }), 200)
  })
  it('does not escape the static root', async () => {
    const { get } = await import('node:http')
    const status = (path) =>
      new Promise((resolve) => {
        const req = get({ host: '127.0.0.1', port: new URL(base).port, path }, (r) => {
          r.resume()
          resolve(r.statusCode)
        })
        req.on('error', () => resolve(0))
      })
    for (const path of ['/..%2fsecret.txt', '/%2e%2e/secret.txt', '/assets/..%2f..%2fsecret.txt']) {
      assert.notEqual(await status(path), 200, path)
    }
    const text = await (await fetch(base + '/..%2fsecret.txt')).text()
    assert.doesNotMatch(text, /top secret/)
  })
  it('refuses to write to static paths', async () => {
    assert.equal((await fetch(base + '/index.html', { method: 'POST' })).status, 405)
  })
})

describe('/api/health', () => {
  it('reports ok while the data directory is writable', async () => {
    const res = await fetch(base + '/api/health')
    assert.equal(res.status, 200)
    assert.deepEqual(await res.json(), { status: 'ok' })
  })
})

describe('/api/progress/:key', () => {
  const put = (key, body, headers = {}, url = base) =>
    fetch(`${url}/api/progress/${key}`, { method: 'PUT', headers: { 'content-type': 'application/json', ...headers }, body: typeof body === 'string' ? body : JSON.stringify(body) })

  it('404s an unknown key and round-trips a stored snapshot', async () => {
    assert.equal((await fetch(`${base}/api/progress/0a1b2`)).status, 404)
    const created = await put('0a1b2', { v: 1, levels: { a: 1 } })
    assert.equal(created.status, 201)
    const got = await fetch(`${base}/api/progress/0a1b2`)
    assert.equal(got.status, 200)
    assert.deepEqual(await got.json(), { v: 1, levels: { a: 1 } })
    assert.equal(got.headers.get('etag'), created.headers.get('etag'))
    assert.equal((await put('0a1b2', { v: 1, levels: { a: 2 } })).status, 200)
  })
  it('validates the key strictly', async () => {
    for (const key of ['ABCDE', '0a1b', '0a1b2c', '0a1bz', '%2e%2e%2f', '0a1b2.json']) {
      assert.equal((await fetch(`${base}/api/progress/${key}`)).status, 400, key)
      assert.equal((await put(key, { v: 1 })).status, 400, key)
    }
    assert.equal((await fetch(`${base}/api/progress/0a1b2/extra`)).status, 404)
  })
  it('rejects bodies that are not JSON objects', async () => {
    assert.equal((await put('0a1b3', '{nope')).status, 400)
    assert.equal((await put('0a1b3', '[1,2]')).status, 400)
    assert.equal((await put('0a1b3', '"text"')).status, 400)
    assert.equal((await put('0a1b3', 'null')).status, 400)
    assert.equal((await fetch(`${base}/api/progress/0a1b3`)).status, 404)
  })
  it('limits the body to about 1 MB without writing anything', async () => {
    const big = JSON.stringify({ blob: 'x'.repeat(1_100_000) })
    const res = await put('0a1b4', big).catch(() => ({ status: 413 }))
    assert.equal(res.status, 413)
    assert.equal((await fetch(`${base}/api/progress/0a1b4`)).status, 404)
    const files = await readdir(dataDir)
    assert.ok(!files.some((f) => f.startsWith('0a1b4')), files.join())
  })
  it('honours If-None-Match: * and If-Match, so two devices cannot silently overwrite each other', async () => {
    const first = await put('0a1b5', { v: 1, n: 1 }, { 'if-none-match': '*' })
    assert.equal(first.status, 201)
    assert.equal((await put('0a1b5', { v: 1, n: 2 }, { 'if-none-match': '*' })).status, 412)
    const etag = first.headers.get('etag')
    assert.equal((await put('0a1b5', { v: 1, n: 3 }, { 'if-match': etag })).status, 200)
    assert.equal((await put('0a1b5', { v: 1, n: 4 }, { 'if-match': etag })).status, 412)
    assert.equal((await put('0a1b6', { v: 1 }, { 'if-match': '"nope"' })).status, 412)
    assert.deepEqual(await (await fetch(`${base}/api/progress/0a1b5`)).json(), { v: 1, n: 3 })
  })
  it('keeps the file intact under concurrent writes (atomic rename, no temp leftovers)', async () => {
    await Promise.all(Array.from({ length: 20 }, (_, i) => put('0a1b7', { v: 1, i, pad: 'p'.repeat(5000) })))
    const body = await (await fetch(`${base}/api/progress/0a1b7`)).json()
    assert.equal(body.v, 1)
    const files = await readdir(dataDir)
    assert.ok(!files.some((f) => f.endsWith('.tmp')), files.join())
  })
  it('refuses other methods and unknown api routes', async () => {
    assert.equal((await fetch(`${base}/api/progress/0a1b2`, { method: 'DELETE' })).status, 405)
    assert.equal((await fetch(`${base}/api/nothing`)).status, 404)
  })
})

describe('/api/log', () => {
  const post = (body, url = base, headers = {}) =>
    fetch(`${url}/api/log`, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: typeof body === 'string' ? body : JSON.stringify(body) })
  const today = () => new Date().toISOString().slice(0, 10)

  it('appends one JSON line per event, with receivedAt, under log/<day>.jsonl', async () => {
    const res = await post({ events: [{ kind: 'session-start', at: 'x' }, { kind: 'comment', text: 'hola' }] })
    assert.equal(res.status, 200)
    assert.deepEqual(await res.json(), { ok: true, stored: 2 })
    const files = await readdir(join(dataDir, 'log'))
    assert.ok(files.some((f) => /^\d{4}-\d{2}-\d{2}\.jsonl$/.test(f)), files.join())
  })
  it('rejects bad shapes and bad JSON without crashing', async () => {
    for (const body of ['{nope', '[]', '{"events":"x"}', '{"events":[]}', '{"events":[1]}', '{"events":[{"kind":"BAD KIND"}]}', '{"events":[{}]}']) {
      assert.equal((await post(body)).status, 400, body)
    }
    const many = { events: Array.from({ length: 501 }, () => ({ kind: 'screen' })) }
    assert.equal((await post(many)).status, 400)
    assert.equal((await fetch(base + '/api/health')).status, 200)
  })
  it('limits the body to 256 KB', async () => {
    const res = await post({ events: [{ kind: 'screen', blob: 'x'.repeat(300_000) }] }).catch(() => ({ status: 413 }))
    assert.equal(res.status, 413)
  })
  it('cannot be read without REVIEW_TOKEN configured', async () => {
    assert.equal((await fetch(`${base}/api/log?day=${today()}`)).status, 404)
    assert.equal((await fetch(`${base}/api/log?day=${today()}&token=`)).status, 404)
  })
  it('serves the lines only with the right token, filtered by kind', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'cursiva-log-'))
    const app = await createApp({ staticDir, dataDir: dir, reviewToken: 's3cret' })
    await new Promise((resolve) => app.listen(0, '127.0.0.1', resolve))
    const url = `http://127.0.0.1:${app.address().port}`
    await post({ events: [{ kind: 'screen', name: 'map' }, { kind: 'comment', text: 'se traba' }] }, url)
    const q = `${url}/api/log?day=${today()}`
    assert.equal((await fetch(q)).status, 404)
    assert.equal((await fetch(q, { headers: { authorization: 'Bearer nope' } })).status, 404)
    const all = await (await fetch(q, { headers: { authorization: 'Bearer s3cret' } })).json()
    assert.equal(all.events.length, 2)
    assert.ok(all.events.every((e) => typeof e.receivedAt === 'string'))
    const comments = await (await fetch(`${q}&kind=comment&token=s3cret`)).json()
    assert.deepEqual(comments.events.map((e) => e.text), ['se traba'])
    assert.equal((await fetch(`${url}/api/log?day=nope`, { headers: { authorization: 'Bearer s3cret' } })).status, 400)
    const empty = await (await fetch(`${url}/api/log?day=2000-01-01`, { headers: { authorization: 'Bearer s3cret' } })).json()
    assert.deepEqual(empty.events, [])
    await new Promise((resolve) => app.close(resolve))
    await rm(dir, { recursive: true, force: true })
  })
  it('has its own rate-limit bucket, separate from progress writes', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'cursiva-logrl-'))
    const app = await createApp({ staticDir, dataDir: dir, logLimit: { windowMs: 60_000, max: 2 } })
    await new Promise((resolve) => app.listen(0, '127.0.0.1', resolve))
    const url = `http://127.0.0.1:${app.address().port}`
    const statuses = []
    for (let i = 0; i < 3; i++) statuses.push((await post({ events: [{ kind: 'screen' }] }, url)).status)
    assert.deepEqual(statuses, [200, 200, 429])
    assert.equal((await fetch(`${url}/api/progress/00000`, { method: 'PUT', body: '{"v":1}' })).status, 201)
    await new Promise((resolve) => app.close(resolve))
    await rm(dir, { recursive: true, force: true })
  })
  it('refuses other methods', async () => {
    assert.equal((await fetch(`${base}/api/log`, { method: 'DELETE' })).status, 405)
  })
})

describe('limits', () => {
  it('rate-limits writes per address and says when to retry', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'cursiva-rl-'))
    const limited = await createApp({ staticDir, dataDir: dir, writeLimit: { windowMs: 60_000, max: 3 } })
    await new Promise((resolve) => limited.listen(0, '127.0.0.1', resolve))
    const url = `http://127.0.0.1:${limited.address().port}`
    const statuses = []
    for (let i = 0; i < 5; i++) {
      const res = await fetch(`${url}/api/progress/00000`, { method: 'PUT', body: '{"v":1}' })
      statuses.push(res.status)
      if (res.status === 429) assert.ok(Number(res.headers.get('retry-after')) >= 1)
    }
    assert.deepEqual(statuses, [201, 200, 200, 429, 429])
    // another address is unaffected
    const other = await fetch(`${url}/api/progress/00000`, { method: 'PUT', body: '{"v":1}', headers: { 'x-forwarded-for': '10.9.9.9' } })
    assert.equal(other.status, 200)
    await new Promise((resolve) => limited.close(resolve))
    await rm(dir, { recursive: true, force: true })
  })
  it('stops creating new keys at the cap but still updates existing ones', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'cursiva-cap-'))
    const capped = await createApp({ staticDir, dataDir: dir, maxKeys: 1 })
    await new Promise((resolve) => capped.listen(0, '127.0.0.1', resolve))
    const url = `http://127.0.0.1:${capped.address().port}`
    const send = (key) => fetch(`${url}/api/progress/${key}`, { method: 'PUT', body: '{"v":1}' })
    assert.equal((await send('00001')).status, 201)
    assert.equal((await send('00002')).status, 507)
    assert.equal((await send('00001')).status, 200)
    await new Promise((resolve) => capped.close(resolve))
    await rm(dir, { recursive: true, force: true })
  })
  it('reports unavailable when the data directory cannot be written', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'cursiva-ro-'))
    const app = await createApp({ staticDir, dataDir: dir })
    await new Promise((resolve) => app.listen(0, '127.0.0.1', resolve))
    await rm(dir, { recursive: true, force: true })
    const res = await fetch(`http://127.0.0.1:${app.address().port}/api/health`)
    assert.equal(res.status, 503)
    await new Promise((resolve) => app.close(resolve))
  })
})

describe('comments of the reviewer tour', () => {
  const code = 'prueba-abc12345'
  const comment = { id: 'aaaaaaaaaaaa', stop: 'letra-m', verdict: 'ajustar', text: ' Muy ancha ', at: '2026-12-27T10:00:00.000Z', levelId: 'm-calco', attempts: 2, approved: 1 }
  const post = (body, to = code) =>
    fetch(`${base}/api/recorrido/${to}`, { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body) })

  it('keeps what is written and gives it back to whoever has the code', async () => {
    assert.deepEqual(await (await fetch(`${base}/api/recorrido/${code}`)).json(), { comments: [] })
    assert.equal((await post({ ...comment, extra: 'no' })).status, 200)
    assert.equal((await post(comment)).status, 200) // sent twice, kept once
    const { comments } = await (await fetch(`${base}/api/recorrido/${code}`)).json()
    assert.deepEqual(comments, [{ ...comment, text: 'Muy ancha' }])
    assert.deepEqual(await (await fetch(`${base}/api/recorrido/otra-abc12345`)).json(), { comments: [] })
  })
  it('refuses a code or a comment out of shape', async () => {
    for (const bad of ['corto', 'CON-MAYUSCULAS-1', '..%2F..%2Fsecret-1']) assert.equal((await post(comment, bad)).status, 400, bad)
    for (const bad of ['{', [], { ...comment, id: '../x' }, { ...comment, verdict: 'x' }, { ...comment, verdict: null, text: ' ' }, { ...comment, text: 'x'.repeat(4001) }, { ...comment, at: 'ayer' }]) {
      assert.equal((await post(bad)).status, 400)
    }
    assert.equal((await post({ ...comment, text: 'x'.repeat(20000) })).status, 413)
    assert.equal((await fetch(`${base}/api/recorrido/${code}`, { method: 'DELETE' })).status, 405)
  })
  it('stops growing at its limits', async () => {
    const store = new TourStore(join(root, 'limits'), { maxTours: 1, maxComments: 2 })
    const add = (id, to = code) => store.add(to, { ...comment, id: id.repeat(12) })
    assert.deepEqual(await Promise.all([add('a'), add('b'), add('c'), add('a')]), ['ok', 'ok', 'full', 'ok'])
    assert.equal(await add('a', 'otra-abc12345'), 'full')
  })
})
