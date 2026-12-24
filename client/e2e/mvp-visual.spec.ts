// A cleaning level (`glass1`, the fish tank) in every state a child sees, at three screens.
import { expect, test, type Page } from '@playwright/test'
import { VIEWPORTS, capture, draw, expectLevel, expectZooMap, onItsSide, resultOf, type ViewportName } from './play'

const TILES = 60
const url = (suffix = '') => `/index.html?dev&nivel=glass1${suffix}`
const fog = (page: Page) => page.locator('rect[data-fog-tile-id]')

/** Down and up the whole pane, one pass per column of the grid. */
const WHOLE_PANE = Array.from({ length: 10 }, (_, col) => {
  const x = (col + 0.5) / 10
  return (col % 2 === 0 ? [[x, 0.05], [x, 0.95]] : [[x, 0.95], [x, 0.05]]) as [number, number][]
}).flat()

for (const [name, viewport] of Object.entries(VIEWPORTS) as [ViewportName, (typeof VIEWPORTS)[ViewportName]][]) {
  test.describe(`mvp visual matrix / ${name}`, () => {
    test.use({ viewport })

    test('start', async ({ page }, info) => {
      await page.goto(url())
      await expectLevel(page, 'glass1', name)
      await expect(fog(page)).toHaveCount(TILES)
      if (name !== 'portrait') await expect(page.getByRole('button', { name: 'Escuchar' })).toBeVisible()
      await capture(page, info, `${name}-start`)
    })

    test('partial', async ({ page }, info) => {
      await page.goto(url('&debug=revelado:45'))
      await expectLevel(page, 'glass1', name)
      await expect(fog(page)).toHaveCount(TILES / 2)
      await capture(page, info, `${name}-partial`)
    })

    test('unfinished: what was cleaned stays clean and the child is told to go on', async ({ page }, info) => {
      await page.goto(url())
      await onItsSide(page, name, async () => {
        await draw(page, [[0.45, 0.5], [0.55, 0.5]])
        await expect(resultOf(page)).toBeVisible()
      })
      await expectLevel(page, 'glass1', name)
      const left = await fog(page).count()
      expect(left).toBeGreaterThan(0)
      expect(left).toBeLessThan(TILES)
      await capture(page, info, `${name}-unfinished`)
    })

    test('success: the pane is clean and the story goes on by itself', async ({ page }, info) => {
      await page.goto(url())
      await onItsSide(page, name, async () => {
        await draw(page, WHOLE_PANE, { steps: 12 })
        await expect(fog(page)).toHaveCount(0)
        await expect(page.getByRole('button', { name: 'Continuar' })).toBeAttached()
        await capture(page, info, `${name}-success`)
      })
      await expect(page.locator('main[data-level-id="glass1"]')).toHaveCount(0)
    })

    test('map-return', async ({ page }, info) => {
      await page.goto(url())
      await page.getByRole('button', { name: 'Volver' }).click()
      await expectZooMap(page, name)
      await capture(page, info, `${name}-map-return`)
    })
  })
}
