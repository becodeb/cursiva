import { expect, test } from '@playwright/test'
import { VIEWPORTS } from './play'

/** The story up to the first letter, as it is played. */
const UP_TO_M = [
  'glass1', 'sand1', 'glass3', 'sand3', 'duck-trail1', 'duck-trail5', 'duck-trail2', 'duck-deduce', 'duck-trail6',
  'duck-trail3', 'duck-trail4', 'duck-puente', 'm-calco', 'm-punteado', 'm-copia',
]

// The road between one letter and the next (docs/32): the map offers a page, its lines come in
// a row, a figurita is won, and there is another page waiting.
test('a page of the notebook goes from the map to its figurita and back to the next page', async ({ page }) => {
  await page.setViewportSize(VIEWPORTS.desktop)
  await page.goto(`/?dev&debug=progreso:${UP_TO_M.join(',')}&nivel=mapa`)
  await page.goto('/?dev')

  for (const number of [1, 2]) {
    await page.locator('[data-page-target]').press('Enter')
    await expect(page.locator('[data-cv-page-head]')).toContainText(`Página ${number}`)
    const total = Number(/de (\d+)$/.exec((await page.locator('[data-cv-page-head]').getAttribute('aria-label'))!)![1])
    for (let line = 1; line <= total; line++) {
      await expect(page.locator('[data-cv-page-head]')).toHaveAttribute('aria-label', `Página ${number}, renglón ${line} de ${total}`)
      await page.getByRole('button', { name: 'Saltar nivel (dev)' }).click()
    }
    await expect(page.locator('[data-cv-page-sticker]')).toBeVisible()
    await page.locator('.cv-page-done-stage').click()
    await expect(page.locator('main.cv-zoo')).toBeVisible()
  }
  // Two pages after the eme, the ene opens on its own sector: Pulpito steps aside.
  await expect(page.locator('[data-page-target]')).toHaveCount(0)
})

test('a page left halfway goes on from the same line', async ({ page }) => {
  await page.setViewportSize(VIEWPORTS.desktop)
  await page.goto(`/?dev&debug=progreso:${UP_TO_M.join(',')}&nivel=mapa`)
  await page.goto('/?dev')
  await page.locator('[data-page-target]').press('Enter')
  await page.getByRole('button', { name: 'Saltar nivel (dev)' }).click()
  await expect(page.locator('[data-cv-page-head]')).toHaveAttribute('aria-label', /renglón 2/)
  await page.reload()
  await page.locator('[data-page-target]').press('Enter')
  await expect(page.locator('[data-cv-page-head]')).toHaveAttribute('aria-label', /renglón 2/)
})
