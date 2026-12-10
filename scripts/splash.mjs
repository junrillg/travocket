// Generates the iOS launch images in public/splash/ (apple-touch-startup-image).
// The bear mark (public/favicon.svg) sits centred at 28% of the width with "Travocket" below it,
// on the light or dark ground. One PNG per device size, per theme.
//
// Run (after editing favicon.svg or the size list), then commit the PNGs:
//   node scripts/splash.mjs
//
// Needs playwright-core and a Chromium. playwright-core is not a project dependency, so either:
//   - install it somewhere and point PLAYWRIGHT_CORE at its package directory, e.g.
//     PLAYWRIGHT_CORE=~/.npm/_npx/<hash>/node_modules/playwright-core node scripts/splash.mjs
//   - or have it resolvable from here (`npm i --no-save playwright-core`).
// Chromium: playwright's own download (`npx playwright install chromium-headless-shell`), or set
// CHROME_PATH to any Chromium/Chrome binary.
// If ImageMagick (`magick`) is on PATH the PNGs are reduced to a 256-colour palette (flat ground,
// so no visible banding); otherwise they are left as rendered.
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, statSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const out = join(root, 'public/splash')

// CSS portrait size and device pixel ratio. Keep in sync with the links in index.html.
const SIZES = [
  [430, 932, 3], [393, 852, 3], [428, 926, 3], [390, 844, 3], [414, 896, 3], [375, 812, 3],
  [414, 896, 2], [375, 667, 2], [320, 568, 2], [440, 956, 3], [402, 874, 3], [420, 912, 3],
]
const THEMES = { light: { bg: '#f2f9fe', ink: '#0b2540' }, dark: { bg: '#0b0f15', ink: '#eef2f7' } }

const require = createRequire(import.meta.url)
const { chromium } = require(process.env.PLAYWRIGHT_CORE || 'playwright-core')

const mark = `data:image/svg+xml;base64,${readFileSync(join(root, 'public/favicon.svg')).toString('base64')}`
const page = (bg, ink) => `<!doctype html><html><body style="margin:0;height:100vh;background:${bg};
  display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4vw;
  font-family:-apple-system,system-ui,'Helvetica Neue',Arial,sans-serif">
  <img src="${mark}" style="width:28vw;height:28vw" alt="">
  <div style="color:${ink};font-size:7vw;font-weight:700;letter-spacing:-0.01em">Travocket</div>
</body></html>`

let magick = true
try { execFileSync('magick', ['-version'], { stdio: 'ignore' }) } catch { magick = false }

mkdirSync(out, { recursive: true })
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined })
try {
  for (const [w, h, dpr] of SIZES) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr })
    const tab = await ctx.newPage()
    for (const [name, { bg, ink }] of Object.entries(THEMES)) {
      const file = join(out, `${name}-${w}x${h}@${dpr}.png`)
      await tab.setContent(page(bg, ink))
      await tab.screenshot({ path: file })
      if (magick) execFileSync('magick', [file, '-strip', '-dither', 'None', '-colors', '256', '-define', 'png:compression-level=9', `PNG8:${file}`])
      console.log(file.slice(root.length + 1), `${Math.round(statSync(file).size / 1024)} KB`)
    }
    await ctx.close()
  }
} finally {
  await browser.close()
}
