// Prints the guide's page to PDF with the browser that the app's tests use.
//   node print.mjs <in.html> <out.pdf>
// It stops if something runs over the edge of its page.
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'

const { chromium } = createRequire(new URL('../../../app/package.json', import.meta.url))('playwright-core')
const [from, to] = process.argv.slice(2)
const browser = await chromium.launch()
try {
  const page = await browser.newPage({ viewport: { width: 794, height: 1055 } })
  const lost = []
  page.on('requestfailed', (one) => lost.push(one.url()))
  await page.goto(pathToFileURL(from).href)
  await page.evaluate(() => document.fonts.ready)
  if (lost.length) throw new Error(`Not found: ${lost.join(', ')}`)
  const over = await page.evaluate(() => [...document.querySelectorAll('.page:not(.cover)')].flatMap((one, i) => {
    const { left, right, top } = one.getBoundingClientRect()
    const foot = one.querySelector('footer').getBoundingClientRect().top
    const bad = [...one.querySelectorAll('.body *')].filter((x) => !x.closest('svg') || x.tagName === 'svg').filter((x) => {
      const r = x.getBoundingClientRect()
      return r.width && (r.right > right - 30 || r.left < left + 30 || r.bottom > foot + 1 || r.top < top)
    })
    // Pictures and words that lie on each other
    const flow = [...one.querySelectorAll('.pic, .top, .row, .body')].filter((x) => x.scrollWidth > x.clientWidth + 2 || x.scrollHeight > x.clientHeight + (x.className === 'top' ? 9 : 3))
    const said = (x) => `${x.tagName}.${x.getAttribute('class') ?? ''} "${(x.textContent ?? '').trim().slice(0, 40)}"`
    const by = Math.round((Math.max(foot, ...bad.map((x) => x.getBoundingClientRect().bottom)) - foot) / 3.78)
    return bad.length || flow.length ? [`page ${i + 2}, ${by} mm: ${[...bad.slice(0, 2), ...flow.slice(0, 2)].map(said).join('; ')}`] : []
  }))
  if (over.length) console.error(`Too full:\n${over.join('\n')}`)
  await page.pdf({ path: to, preferCSSPageSize: true, printBackground: true, tagged: true, outline: false })
  process.exitCode = over.length ? 1 : 0
} finally {
  await browser.close()
}
