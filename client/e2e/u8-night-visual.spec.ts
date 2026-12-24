// A night level (`night2`, two things hidden in the dark) in every state, at three screens.
import { expect, test } from '@playwright/test'
import { VIEWPORTS, capture, draw, expectLevel, expectZooMap, onItsSide, resultOf, type ViewportName } from './play'

const URL = '/index.html?dev&nivel=night2'
/** Where `night2` hides them (`levels/catalog.ts`), as shares of the sheet. */
const first = [0.26, 0.3] as const
const second = [0.74, 0.7] as const

for (const [name, viewport] of Object.entries(VIEWPORTS) as [ViewportName, (typeof VIEWPORTS)[ViewportName]][]) {
  test.describe(`u8 night visual / ${name}`, () => {
    test.use({ viewport })

    test('start: all dark, nothing found', async ({ page }, info) => {
      await page.goto(URL)
      await expectLevel(page, 'night2', name)
      await expect(page.locator('[data-night-discovery]')).toHaveCount(0)
      await expect(page.locator('[data-night-veil-base]')).toHaveCount(1)
      await capture(page, info, `${name}-start`)
    })

    test('partial: the torch opens a round light under the finger', async ({ page }, info) => {
      await page.goto(URL)
      await onItsSide(page, name, async () => {
        await draw(page, [[0.5, 0.9], [0.5, 0.88]], { lift: false })
        await expect(page.locator('[data-night-veil-ring]')).toHaveCount(5)
        await capture(page, info, `${name}-partial`)
        await page.mouse.up()
      })
      await expectLevel(page, 'night2', name)
    })

    test('unfinished: one is found and stays found', async ({ page }, info) => {
      await page.goto(URL)
      await onItsSide(page, name, async () => {
        await draw(page, [first, [first[0] + 0.03, first[1] + 0.03]])
        await expect(resultOf(page)).toBeVisible()
      })
      await expectLevel(page, 'night2', name)
      await expect(page.locator('[data-night-discovery]')).toHaveCount(1)
      await capture(page, info, `${name}-unfinished`)
    })

    test('success: both found, the lights come on and the story goes on by itself', async ({ page }, info) => {
      await page.goto(URL)
      await onItsSide(page, name, async () => {
        await draw(page, [first, second], { steps: 20 })
        await expect(page.locator('[data-night-discovery]')).toHaveCount(2)
        await expect(page.locator('[data-night-celebration]')).toBeAttached()
        await capture(page, info, `${name}-success`)
      })
      // The lit scene stays to be looked at (`celebrationHold`), longer than the usual wait.
      await expect(page.locator('main[data-level-id="night2"]')).toHaveCount(0, { timeout: 12_000 })
    })

    test('map-return', async ({ page }, info) => {
      await page.goto(URL)
      await page.getByRole('button', { name: 'Volver' }).click()
      await expectZooMap(page, name)
      await capture(page, info, `${name}-map-return`)
    })
  })
}
