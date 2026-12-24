import { expect, test, type Page } from '@playwright/test'
import { expectLevel, expectZooMap } from './play'

/** Makes `matchMedia`, which the screens ask for while they draw, throw for the callers whose
 *  file is named in `culprits`, until it is told otherwise. */
async function breakable(page: Page): Promise<(culprits: string) => Promise<void>> {
  await page.addInitScript(() => {
    const real = window.matchMedia.bind(window)
    window.matchMedia = (query) => {
      const culprits = sessionStorage.getItem('romper')
      const error = new Error('rotura de prueba')
      if (culprits && new RegExp(culprits).test(error.stack ?? '')) throw error
      return real(query)
    }
  })
  return (culprits) => page.evaluate((v) => sessionStorage.setItem('romper', v), culprits)
}

test('a level that breaks shows one way on, and it leads to the map', async ({ page }) => {
  const setBroken = await breakable(page)
  await page.goto('/')
  await setBroken('GameScreen')
  await page.goto('/?dev&nivel=glass1')
  await expect(page.locator('main.cv-rescue')).toBeVisible()
  await expect(page.getByRole('heading', { level: 1 })).toContainText('se me enredaron')

  const errors = await page.evaluate(() => localStorage.getItem('cursiva.log.queue.v1') ?? '')
  await page.getByRole('button', { name: 'Seguir' }).click()
  await expectZooMap(page, 'desktop')
  // Whether it was sent or is still waiting, the break leaves a trace.
  await expect.poll(async () => errors + (await page.evaluate(() => localStorage.getItem('cursiva.log.queue.v1') ?? ''))).toContain('rotura de prueba')
})

test('a second break right after opens the app again', async ({ page }) => {
  const setBroken = await breakable(page)
  await page.goto('/')
  await setBroken('GameScreen|ZooMap')
  await page.goto('/?dev&nivel=glass1')
  await expect(page.locator('main.cv-rescue')).toBeVisible()
  await page.getByRole('button', { name: 'Seguir' }).click()
  // The map is broken too.
  await expect(page.locator('main.cv-rescue')).toBeVisible()
  await setBroken('')
  await page.getByRole('button', { name: 'Seguir' }).click()
  await expectLevel(page, 'glass1', 'desktop')
})

test('the rescue still works when Pulpito himself is what breaks', async ({ page }) => {
  const setBroken = await breakable(page)
  await page.goto('/')
  await setBroken('GameScreen|Puppet')
  await page.goto('/?dev&nivel=glass1')
  await expect(page.locator('main.cv-rescue')).toBeVisible()
  await expect(page.locator('.cv-rescue-octopus')).toHaveCount(0)
  await setBroken('')
  await page.getByRole('button', { name: 'Seguir' }).click()
  await expectZooMap(page, 'desktop')
})
