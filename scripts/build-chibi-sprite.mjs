// Builds src/assets/chibi-pieces.svg (cm-chessboard sprite, 100x100 tiles)
// from standalone piece SVGs. CSS classes and variables are resolved in a
// headless browser and written out as plain attributes, so the sprite does not
// leak styles into the page.
//
// Usage: node scripts/build-chibi-sprite.mjs <dir-with-piece-svgs>
// Expects koenig, dame, turm, laeufer, springer, bauer (+ -schwarz variants).
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from 'playwright'

const src = process.argv[2]
if (!src) throw new Error('usage: build-chibi-sprite.mjs <dir>')
const NAMES = {
  k: 'koenig',
  q: 'dame',
  r: 'turm',
  b: 'laeufer',
  n: 'springer',
  p: 'bauer',
}
const PROPS = [
  'fill',
  'stroke',
  'stroke-width',
  'stroke-linejoin',
  'stroke-linecap',
  'opacity',
  'stroke-opacity',
  'fill-opacity',
]
// Piece artwork spans roughly x -8..208, y -45..308 in source units.
// Fit the artwork between y = TOP and y = BOTTOM of the 100x100 tile (leaving a
// gap below the base) and widen it by WIDEN for chunkier bodies on the board.
const TOP = 3
const BOTTOM = 91
const WIDEN = 1.3
const SY = (BOTTOM - TOP) / 353
const SX = SY * WIDEN
const TRANSFORM = `translate(${(50 - 100 * SX).toFixed(2)} ${(TOP + 45 * SY).toFixed(2)}) scale(${SX.toFixed(5)} ${SY.toFixed(5)})`

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
})
const page = await browser.newPage()
const tiles = []
for (const color of ['w', 'b']) {
  for (const [type, name] of Object.entries(NAMES)) {
    const id = color + type
    const svg = readFileSync(
      join(src, `${name}${color === 'b' ? '-schwarz' : ''}.svg`),
      'utf8',
    )
    await page.setContent(`<!DOCTYPE html><body>${svg}</body>`)
    const inner = await page.evaluate(
      ([props, prefix]) => {
        const root = document.querySelector('svg')
        const els = [...root.querySelectorAll('*')].filter(
          (e) => e.tagName !== 'style',
        )
        const computed = els.map((e) => {
          const cs = getComputedStyle(e)
          return props.map((p) => [p, cs.getPropertyValue(p)])
        })
        els.forEach((e, i) => {
          for (const [p, v] of computed[i]) {
            if (!v) continue
            if (p === 'fill' && v.startsWith('url(')) {
              e.setAttribute(
                p,
                v.replace(/url\("?#([^")]+)"?\)/, `url(#${prefix}-$1)`),
              )
            } else e.setAttribute(p, v)
          }
          e.removeAttribute('class')
          e.removeAttribute('style')
          if (e.id) e.id = `${prefix}-${e.id}`
          const cp = e.getAttribute('clip-path')
          if (cp)
            e.setAttribute(
              'clip-path',
              cp.replace(/url\("?#([^")]+)"?\)/, `url(#${prefix}-$1)`),
            )
        })
        root.querySelector('style')?.remove()
        return root.innerHTML
      },
      [PROPS, `chibi-${id}`],
    )
    tiles.push(`<g id="${id}"><g transform="${TRANSFORM}">${inner}</g></g>`)
  }
}
await browser.close()
const out = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 100 100">
  <!-- Chibi family pieces: comic caricatures. Sprite for cm-chessboard. -->
${tiles.join('\n')}
</svg>
`
writeFileSync(new URL('../src/assets/chibi-pieces.svg', import.meta.url), out)
console.log('wrote src/assets/chibi-pieces.svg', out.length, 'bytes')
