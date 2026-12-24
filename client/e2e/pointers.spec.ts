// Whose hand is writing: real touches and a real pen, sent through the browser's own input
// pipeline (a synthetic PointerEvent would skip capture, coalescing and `isPrimary`).
import { expect, test, type CDPSession, type Page } from '@playwright/test'

test.use({ viewport: { width: 1024, height: 768 }, hasTouch: true })

type XY = { x: number; y: number }

const touch = (cdp: CDPSession, type: 'touchStart' | 'touchMove' | 'touchEnd', points: readonly (XY & { id: number })[]) =>
  cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map((p) => ({ x: p.x, y: p.y, id: p.id })) })

const pen = (cdp: CDPSession, type: 'mousePressed' | 'mouseMoved' | 'mouseReleased', at: XY) =>
  cdp.send('Input.dispatchMouseEvent', {
    type, ...at, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1, pointerType: 'pen',
  })

async function openSheet(page: Page): Promise<{ cdp: CDPSession; ink: () => Promise<string> }> {
  await page.goto('/trace-canvas-harness.html?policy=settled')
  const ink = page.locator('path[data-ink-policy="settled"]')
  await expect(ink).toBeAttached()
  return { cdp: await page.context().newCDPSession(page), ink: async () => (await ink.getAttribute('d')) ?? '' }
}

test('a hand resting on the sheet does not block the finger that draws', async ({ page }) => {
  const { cdp, ink } = await openSheet(page)
  const palm = { id: 1, x: 100, y: 300 }
  await touch(cdp, 'touchStart', [palm])
  await touch(cdp, 'touchStart', [palm, { id: 2, x: 200, y: 100 }])
  for (let x = 220; x <= 400; x += 20) await touch(cdp, 'touchMove', [palm, { id: 2, x, y: 100 }])
  await expect.poll(ink).toMatch(/Q/)
  await touch(cdp, 'touchEnd', [])
  // Nothing of the hand is in the line: it all happens at the finger's height.
  const ys = [...(await ink()).matchAll(/[\d.]+ ([\d.]+)/g)].map((m) => Number(m[1]))
  expect(Math.max(...ys) - Math.min(...ys)).toBeLessThan(5)
})

test('a second finger does not join a stroke already under way', async ({ page }) => {
  const { cdp, ink } = await openSheet(page)
  await touch(cdp, 'touchStart', [{ id: 1, x: 100, y: 100 }])
  await touch(cdp, 'touchMove', [{ id: 1, x: 160, y: 100 }])
  await touch(cdp, 'touchStart', [{ id: 1, x: 160, y: 100 }, { id: 2, x: 300, y: 300 }])
  await touch(cdp, 'touchMove', [{ id: 1, x: 220, y: 100 }, { id: 2, x: 400, y: 350 }])
  await touch(cdp, 'touchEnd', [])
  await expect.poll(ink).toMatch(/L/)
  const ys = [...(await ink()).matchAll(/[\d.]+ ([\d.]+)/g)].map((m) => Number(m[1]))
  expect(Math.max(...ys) - Math.min(...ys)).toBeLessThan(5)
})

test('the pen takes the sheet from a palm that landed first', async ({ page }) => {
  const { cdp, ink } = await openSheet(page)
  await touch(cdp, 'touchStart', [{ id: 1, x: 100, y: 330 }])
  await touch(cdp, 'touchMove', [{ id: 1, x: 130, y: 330 }])
  await pen(cdp, 'mousePressed', { x: 200, y: 100 })
  for (let x = 220; x <= 400; x += 20) await pen(cdp, 'mouseMoved', { x, y: 100 })
  await pen(cdp, 'mouseReleased', { x: 400, y: 100 })
  await expect.poll(ink).toMatch(/Q/)
  const ys = [...(await ink()).matchAll(/[\d.]+ ([\d.]+)/g)].map((m) => Number(m[1]))
  expect(Math.max(...ys) - Math.min(...ys)).toBeLessThan(5)
})

test('a sheet hidden in the middle of a stroke still draws when it comes back', async ({ page }) => {
  const { cdp, ink } = await openSheet(page)
  await touch(cdp, 'touchStart', [{ id: 1, x: 100, y: 100 }])
  await touch(cdp, 'touchMove', [{ id: 1, x: 200, y: 100 }])
  await expect.poll(ink).not.toBe('')
  const sheet = page.locator('svg').first()
  // The browser drops the capture without any pointerup.
  await sheet.evaluate((el: SVGSVGElement) => { for (let id = 0; id < 50; id++) if (el.hasPointerCapture(id)) el.releasePointerCapture(id) })
  await touch(cdp, 'touchMove', [{ id: 1, x: 210, y: 100 }])
  await touch(cdp, 'touchEnd', [])
  await expect.poll(ink).toBe('')
  await touch(cdp, 'touchStart', [{ id: 1, x: 100, y: 200 }])
  await touch(cdp, 'touchMove', [{ id: 1, x: 200, y: 200 }])
  await touch(cdp, 'touchEnd', [])
  await expect.poll(ink).not.toBe('')
})

test('an i is finished by tapping its dot', async ({ page }) => {
  await page.goto('/index.html?dev&nivel=i-calco')
  await page.getByRole('button', { name: 'Seguir' }).click() // the animal turning into the letter
  const sheet = page.locator('.cv-sheet > svg')
  await expect(sheet).toBeVisible()
  await page.waitForTimeout(500)
  const strokes = await sheet.evaluate((el: SVGSVGElement) => {
    const guides = [...el.querySelectorAll<SVGPathElement>('path[stroke="#d6a873"]')]
    return guides.map((path) => {
      const m = path.getScreenCTM()!
      const total = path.getTotalLength()
      return Array.from({ length: 41 }, (_, i) => {
        const p = path.getPointAtLength((total * i) / 40).matrixTransform(m)
        return { x: p.x, y: p.y }
      })
    })
  })
  expect(strokes).toHaveLength(2)
  const [body, dot] = strokes
  await page.mouse.move(body[0].x, body[0].y)
  await page.mouse.down()
  for (const p of body) { await page.mouse.move(p.x, p.y); await page.waitForTimeout(12) }
  await page.mouse.up()
  await page.touchscreen.tap(dot[0].x, dot[0].y)
  await expect(page.getByRole('status', { name: '¡Muy bien!' })).toBeVisible()
})
