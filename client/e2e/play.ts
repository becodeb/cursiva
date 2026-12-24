// What every browser check of a level shares. Children play with no words on the screen, so
// the controls are found by the names a screen reader gives them.
import { expect, type Locator, type Page, type TestInfo } from '@playwright/test'

export const VIEWPORTS = {
  desktop: { width: 1280, height: 720 },
  landscape: { width: 844, height: 390 },
  portrait: { width: 390, height: 844 },
} as const

export type ViewportName = keyof typeof VIEWPORTS

/** The page the child draws on: the canvas itself, never the art nested inside it. */
export const sheetOf = (page: Page): Locator => page.locator('.cv-sheet > svg')

/** Points given as a share of the 1000 x 600 sheet, wherever the screen puts it. */
export async function draw(page: Page, points: readonly (readonly [number, number])[], options: { steps?: number; lift?: boolean } = {}): Promise<void> {
  const screen = await sheetOf(page).evaluate((node, pts) => {
    const matrix = (node as unknown as SVGSVGElement).getScreenCTM()
    if (!matrix) throw new Error('the sheet is not on the screen')
    return pts.map(([x, y]) => {
      const p = new DOMPoint(x * 1000, y * 600).matrixTransform(matrix)
      return { x: p.x, y: p.y }
    })
  }, points)
  await page.mouse.move(screen[0].x, screen[0].y)
  await page.mouse.down()
  for (const p of screen.slice(1)) await page.mouse.move(p.x, p.y, { steps: options.steps ?? 8 })
  if (options.lift !== false) await page.mouse.up()
}

/** A phone held upright asks to be turned: the drawing itself always happens sideways. */
export async function onItsSide(page: Page, viewport: ViewportName, play: () => Promise<void>): Promise<void> {
  if (viewport === 'portrait') await page.setViewportSize(VIEWPORTS.landscape)
  await expect(sheetOf(page)).toBeVisible()
  await play()
  if (viewport === 'portrait') await page.setViewportSize(VIEWPORTS.portrait)
}

export async function expectLevel(page: Page, levelId: string, viewport: ViewportName): Promise<void> {
  await expect(page.locator(`main.cv-play[data-level-id="${levelId}"]`)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Volver' })).toBeVisible()
  if (viewport === 'portrait') {
    await expect(page.getByRole('status').filter({ hasText: /girá el dispositivo/i })).toBeVisible()
    await expect(sheetOf(page)).toBeHidden()
  } else {
    await expect(sheetOf(page)).toBeVisible()
  }
}

export async function expectZooMap(page: Page, viewport: ViewportName): Promise<void> {
  await expect(page.locator('main.cv-zoo')).toBeVisible()
  if (viewport === 'portrait') {
    await expect(page.getByRole('status', { name: /girá el dispositivo/i })).toBeVisible()
    await expect(page.getByLabel('El zoológico del Pulpito')).toBeHidden()
    return
  }
  await expect(page.getByLabel('El zoológico del Pulpito')).toBeVisible()
}

export const resultOf = (page: Page): Locator => page.getByRole('status', { name: 'Resultado del intento' })

export async function capture(page: Page, testInfo: TestInfo, name: string): Promise<void> {
  const path = testInfo.outputPath(`${name}.png`)
  await page.screenshot({ path, animations: 'disabled' })
  testInfo.attachments.push({ name, path, contentType: 'image/png' })
}
