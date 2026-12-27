import { expect, test, type FrameLocator, type Page } from '@playwright/test'

const CODE = 'prueba-abc12345'

/** A server that keeps what it is sent, or one that is not there. */
async function serve(page: Page, up = true): Promise<unknown[]> {
  const comments: unknown[] = []
  await page.route(`**/api/recorrido/${CODE}`, async (route) => {
    if (!up) return route.abort()
    if (route.request().method() === 'GET') return route.fulfill({ json: { comments } })
    comments.push(route.request().postDataJSON())
    return route.fulfill({ json: { ok: true } })
  })
  return comments
}

/** Gets to the end of whatever the stop shows, the way a reviewer would, skipping the tracing. */
async function finish(page: Page, stop: FrameLocator): Promise<void> {
  const over = page.getByRole('button', { name: /sin comentar$/ })
  const ways = [
    stop.getByRole('button', { name: /^Saltar (nivel|deducción) \(dev\)$/ }),
    stop.getByRole('button', { name: 'Ir al mapa' }),
    stop.locator('[data-page-target]'),
    stop.locator('.cv-page-done-stage'),
    stop.locator('.cv-go'),
    stop.locator('main'),
  ]
  for (let i = 0; i < 60 && !(await over.isVisible()); i++) {
    for (const way of ways) {
      if (!(await way.first().isVisible().catch(() => false))) continue
      await way.first().click({ timeout: 1000, force: true }).catch(() => {})
      break
    }
    await page.waitForTimeout(250)
  }
  await expect(over).toBeVisible()
}

test('every stop opens, ends by itself and leads to the next one', async ({ page }) => {
  test.setTimeout(180_000)
  await serve(page)
  await page.goto(`/?recorrido=${CODE}`)
  await page.getByRole('button', { name: 'Empezar' }).click()
  const where = page.locator('.cv-tour-count')
  const total = Number(/de (\d+)$/.exec((await where.textContent())!)![1])
  for (let n = 1; n <= total; n++) {
    await expect(where).toHaveText(`${n} de ${total}`)
    await page.getByRole('button', { name: 'Probar esta parte' }).click()
    if (n === total) break
    await test.step(`stop ${n}`, () => finish(page, page.frameLocator('iframe')))
    await page.getByRole('button', { name: /sin comentar$/ }).click()
  }
  // The last map has no end: the reviewer closes the tour.
  await expect(page.frameLocator('iframe').locator('main.cv-zoo')).toBeVisible()
  await page.getByRole('button', { name: 'Terminar', exact: true }).click()
  await expect(page.getByRole('heading', { name: '¡Gracias por el recorrido!' })).toBeVisible()
  // Nothing of it reached the children of this device.
  const keys = await page.evaluate(() => Object.keys(localStorage))
  expect(keys.filter((k) => /levels\.v1|libreta|profiles/.test(k))).toEqual([])
})

test('a comment made without connection arrives later, and is there for who reads', async ({ page }) => {
  await serve(page, false)
  await page.goto(`/?recorrido=${CODE}`)
  await page.getByRole('button', { name: 'Empezar' }).click()
  await page.getByRole('button', { name: 'Siguiente' }).click()
  await page.getByRole('button', { name: 'Probar esta parte' }).click()
  await expect(page.frameLocator('iframe').locator('main.cv-play')).toBeVisible()
  await page.getByRole('button', { name: 'Comentar' }).click()
  await page.getByRole('button', { name: 'Le ajustaría algo' }).click()
  await page.getByRole('textbox').fill('Muy largo')
  await page.getByRole('button', { name: 'Guardar' }).click()
  await page.unrouteAll()

  const received = await serve(page)
  await page.reload()
  await expect(page.getByRole('button', { name: 'Seguir en la parte 2' })).toBeVisible()
  await expect.poll(() => received.length).toBe(1)
  expect(received[0]).toMatchObject({ stop: 'vidrio', verdict: 'ajustar', text: 'Muy largo', levelId: 'glass1' })

  await page.evaluate(() => localStorage.clear())
  await page.goto(`/?recorrido=${CODE}&comentarios`)
  await expect(page.getByRole('heading', { name: '2. Limpiar el vidrio' })).toBeVisible()
  await expect(page.getByText('Muy largo')).toBeVisible()
})
