import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'

const BASE = process.env.URL || 'http://127.0.0.1:5173/'
const OUT = process.env.OUT || 'screenshots'
const WIDTH = Number(process.env.WIDTH || 1600)
const HEIGHT = Number(process.env.HEIGHT || 900)
const SLIDES = Number(process.env.SLIDES || 10)
const HEADLESS = process.env.HEADLESS === '1'

mkdirSync(OUT, { recursive: true })

const browser = await chromium.launch({ headless: HEADLESS })
const page = await browser.newPage({ viewport: { width: WIDTH, height: HEIGHT }, deviceScaleFactor: 1 })

const logs = []
page.on('console', (msg) => {
  if (msg.type() === 'error') logs.push(`[${msg.type()}] ${msg.text()}`)
})
page.on('pageerror', (err) => logs.push(`[pageerror] ${err.message}`))

await page.goto(BASE, { waitUntil: 'networkidle' })
await page.waitForFunction(
  () => getComputedStyle(document.querySelector('#loader')).display === 'none',
  null,
  { timeout: 60000 }
)
await page.waitForFunction(() => window.__backdrop?.ready === true, null, { timeout: 120000 })
await page.waitForTimeout(3000)

for (let i = 0; i < SLIDES; i++) {
  await page.evaluate((n) => window.__deck.slide(n), i)
  await page.waitForTimeout(i === 5 ? 5200 : 3200)
  const n = String(i + 1).padStart(2, '0')
  await page.screenshot({ path: `${OUT}/slide-${n}.png` })
  console.log(`captured ${n}`)
}

const info = await page.evaluate(() => {
  const active = document.querySelector('.reveal .slides > section.present')
  const gl = document.querySelector('#webgl').getContext('webgl2')
  const dbg = gl.getExtension('WEBGL_debug_renderer_info')
  return {
    scene: active?.dataset.scene,
    title: document.title,
    slides: document.querySelectorAll('.reveal .slides > section').length,
    renderer: dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : 'n/a',
  }
})

console.log(JSON.stringify(info, null, 2))
if (logs.length) console.log('LOGS:\n' + logs.slice(0, 30).join('\n'))
await browser.close()
