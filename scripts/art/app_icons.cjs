// Draws the app icons and the tab icon from the octopus the game itself draws, so the
// icon on a tablet's home screen is the same paper character as inside.
//   npm run dev -w client -- --port 5199
//   node scripts/art/app_icons.cjs http://127.0.0.1:5199
const path = require('path')
const { chromium } = require('playwright')

const base = process.argv[2] || 'http://127.0.0.1:5199'
const out = path.join(__dirname, '../../client/public/icons')

/** The octopus on a round of sea-green paper. `scale` is how much of the icon he fills. */
const page = (svg, { scale, bare }) => `<!doctype html><style>
html,body{margin:0;width:100vw;height:100vh;overflow:hidden;background:${bare ? 'transparent' : '#fff4d8'}}
.disc{position:absolute;left:50%;top:50%;width:${scale + 12}vw;height:${scale + 12}vw;transform:translate(-50%,-50%);border-radius:50%;background:#8fd0c4;box-shadow:1.2vw 2vw 0 rgba(16,28,24,.25)}
svg{position:absolute;left:50%;top:50%;width:${scale}vw;height:${scale}vw;transform:translate(-50%,-50%)}
</style>${bare ? '' : '<div class="disc"></div>'}${svg}`

;(async () => {
  const browser = await chromium.launch()
  const game = await browser.newPage({ viewport: { width: 1024, height: 768 }, reducedMotion: 'reduce' })
  await game.goto(`${base}/?dev&debug=progreso:duck-trail1`)
  await game.waitForTimeout(3000)
  await game.locator('button[aria-label*="Pulpito"]').first().click({ force: true })
  await game.waitForSelector('.cv-wardrobe-stage .cv-puppet')
  const svg = await game.evaluate(() => {
    const el = document.querySelector('.cv-wardrobe-stage .cv-puppet')
    const box = el.getBBox()
    const side = Math.max(box.width, box.height)
    el.setAttribute('viewBox', `${box.x + box.width / 2 - side / 2} ${box.y + box.height / 2 - side / 2} ${side} ${side}`)
    el.removeAttribute('width')
    el.removeAttribute('height')
    el.removeAttribute('style')
    return el.outerHTML
  })
  const icons = [
    ['icon-512.png', 512, { scale: 74 }],
    ['icon-192.png', 192, { scale: 74 }],
    ['apple-touch-icon.png', 180, { scale: 74 }],
    // A launcher may crop this one to a circle of 80%: he stays well inside it.
    ['icon-maskable-512.png', 512, { scale: 56 }],
    ['favicon.png', 96, { scale: 98, bare: true }],
  ]
  for (const [name, size, look] of icons) {
    const p = await browser.newPage({ viewport: { width: size, height: size } })
    await p.setContent(page(svg, look))
    await p.screenshot({ path: path.join(out, name), omitBackground: !!look.bare })
    await p.close()
  }
  await browser.close()
})()
