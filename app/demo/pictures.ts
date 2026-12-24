// Makes the pictures of the front page, and `app` for the app's own document: the real app with the pretend Clover, photographed on its demo page.
//   npm run demo && node demo/pictures.ts [name ...]
// The moving one, `tap`, needs img2webp: brew install webp, or apt install webp.
// Each has a second one for people who read GitHub in dark colours: the same phones at ten past three in the morning.
import { execFileSync } from 'node:child_process'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { chromium, type Browser, type Page } from 'playwright-core'
import type { State } from './family.ts'
import type { Demo } from './open.ts'
import type { Choices } from '../src/ui/choices.ts'

interface Shot {
  look: Choices['look']
  state?: State
  address?: string // {bottle} is the newest bottle.
  taps?: string[] // Buttons, by what they say
  scroll?: number
  night?: Omit<Shot, 'look' | 'night'> // What's different in the picture for the night
}
type Corner = [number, number]

const root = fileURLToPath(new URL('../..', import.meta.url))
const out = join(root, 'docs/v2/images')
const demo = pathToFileURL(join(root, 'app/build/demo.html')).href
const times = { day: '2026-12-22T14:10', night: '2026-12-22T03:10' }
type Time = keyof typeof times

const all = (one: Omit<Shot, 'look'>): Shot[] => (['hills', 'bloom', 'blocks'] as const).map((look) => ({ look, ...one }))
const rows: Record<string, Shot[]> = {
  app: all({}),
  days: all({ address: 'days' }),
  twins: all({ state: 'twins' }),
  family: [{ look: 'hills', address: 'away/1797904800', night: { address: 'away/1797885000' } }, { look: 'bloom', address: 'us' }, { look: 'blocks', state: 'helper' }],
  book: [{ look: 'bloom', address: 'book' }, { look: 'hills', address: 'month/2' }, { look: 'blocks', address: 'poster/2' }],
  doctor: [{ look: 'blocks', address: 'medicine' }, { look: 'hills', address: 'growth' }, { look: 'bloom', address: 'doctor' }],
}

// What an iPhone draws around an app from the Home Screen
const [screenWidth, screenHeight] = [390, 844]
const phoneStyle = `
  * { box-sizing: border-box; margin: 0 }
  body { background: transparent }
  .screen { position: relative; width: ${screenWidth}px; height: ${screenHeight}px; border-radius: 50px; overflow: hidden }
  .screen img { display: block; width: 100%; height: 100% }
  .status { position: absolute; inset: 0 0 auto; height: 54px; padding: 18px 30px 0 46px; display: flex; justify-content: space-between; font: 600 17px/22px system-ui }
  .status svg { height: 13px; margin-top: 4px }
  .island { position: absolute; top: 11px; left: calc(50% - 62px); width: 124px; height: 36px; border-radius: 18px; background: #000 }
  .bar { position: absolute; bottom: 8px; left: calc(50% - 70px); width: 140px; height: 5px; border-radius: 3px; background: currentcolor }
`
const signs = `<svg viewBox="0 0 78 13" fill="currentColor"><rect x="0" y="8" width="3.4" height="5" rx="1"/><rect x="5" y="5.5" width="3.4" height="7.5" rx="1"/><rect x="10" y="3" width="3.4" height="10" rx="1"/><rect x="15" y="0" width="3.4" height="13" rx="1"/><path d="M25 4.2a12 12 0 0 1 16 0l-1.7 1.9a9.4 9.4 0 0 0-12.6 0zM28 7.5a7.4 7.4 0 0 1 10 0l-1.8 1.9a4.8 4.8 0 0 0-6.4 0zM30.9 10.7a3.2 3.2 0 0 1 4.2 0L33 13z"/><rect x="48.5" y=".5" width="24" height="12" rx="3.6" fill="none" stroke="currentColor" opacity=".45"/><rect x="50.5" y="2.5" width="17" height="8" rx="1.9"/><path d="M74.5 4.5v4c.9-.3 1.5-1.1 1.5-2s-.6-1.7-1.5-2z" opacity=".5"/></svg>`

const data = (png: Buffer) => `data:image/png;base64,${png.toString('base64')}`

// Runs in the page. Goes there as a link does.
async function open(address: string) {
  const { clover, ready } = window.demo as unknown as Demo
  await ready
  const newest = (kind: string) => [...clover.entries.value.values()].map((one) => one.entry).filter((one) => one.kind === kind && !one.removed).sort((a, b) => b.at - a.at)[0]
  location.hash = `#/${address.replace(/{(\w+)}/, (_, kind: string) => newest(kind)!.id)}`
  dispatchEvent(new PopStateEvent('popstate'))
}

/** The app on one phone, with the signs of an iPhone in the colour that can be read there. */
async function photograph(browser: Browser, shot: Shot, time: Time): Promise<string> {
  const { look, state = 'usual', address = '', taps = [], scroll = 0 } = { ...shot, ...(time === 'night' ? shot.night : {}) }
  const context = await browser.newContext({ viewport: { width: screenWidth, height: screenHeight }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, reducedMotion: 'reduce' })
  try {
    await context.addInitScript((kept) => localStorage.setItem('clover.choices', kept), JSON.stringify({ look, text: 'phone', hand: 'right', night: 'amber', clock: '12' }))
    const page = await context.newPage()
    page.on('pageerror', (error) => { throw error })
    await page.goto(`${demo}?state=${state}&at=${times[time]}&days=78&still=true`)
    await page.addStyleTag({ content: ':root { --top: 54px !important; --bottom: 26px !important }' })
    await page.waitForFunction(() => document.querySelector('.app')?.firstElementChild)
    await page.evaluate(open, address)
    await page.waitForTimeout(700)
    for (const name of taps) {
      await page.getByRole('button', { name }).first().tap()
      await page.waitForTimeout(500)
    }
    if (scroll) await page.evaluate((by) => (document.querySelector('.sheet .body') ?? document.scrollingElement)!.scrollBy(0, by), scroll)
    await page.waitForTimeout(300)
    const png = await page.screenshot()
    // White or black, whichever can be read on what's behind it
    const light = async (y: number) => page.evaluate(async ([src, y]) => {
      const image = Object.assign(new Image(), { src })
      await image.decode()
      const at = new OffscreenCanvas(1, 1).getContext('2d')!
      at.drawImage(image, 60, y as number, 160, 20, 0, 0, 1, 1)
      const [r = 0, g = 0, b = 0] = at.getImageData(0, 0, 1, 1).data
      return (r * 0.3 + g * 0.6 + b * 0.1) / 255
    }, [data(png), y] as const)
    const ink = (light: number) => (light > 0.6 ? '#120d0a' : time === 'night' ? 'rgb(255 255 255 / .62)' : '#fff')
    const [top, foot] = [ink(await light(50)), ink(await light(screenHeight * 2 - 24))]
    const clock = time === 'day' ? '2:10' : '3:10'
    return `<div class="screen"><img src="${data(png)}"><div class="status" style="color:${top}"><span>${clock}</span>${signs}</div><i class="island"></i><i class="bar" style="color:${foot}"></i></div>`
  } finally {
    await context.close()
  }
}

// Photographed at twice its size, so that slanted edges are smooth
async function keep(page: Page, name: string, quality: number) {
  const png = await page.locator('#picture').screenshot({ omitBackground: true })
  const webp = await page.evaluate(async ([src, quality]) => {
    const image = Object.assign(new Image(), { src })
    await image.decode()
    const canvas = Object.assign(document.createElement('canvas'), { width: image.width / 2, height: image.height / 2 })
    const ctx = canvas.getContext('2d')!
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
    return canvas.toDataURL('image/webp', quality as number).split(',')[1]!
  }, [data(png), quality] as const)
  await mkdir(out, { recursive: true })
  await writeFile(join(out, `${name}.webp`), Buffer.from(webp, 'base64'))
  console.log(`${name}.webp  ${Math.round(webp.length * 0.75 / 1024)} KB`)
}

// Phones side by side, on nothing, so they stand on a light and on a dark page
async function row(browser: Browser, name: string, time: Time) {
  const phones = await Promise.all(rows[name]!.map((one) => photograph(browser, one, time)))
  const page = await browser.newPage({ viewport: { width: 1420, height: 1000 }, deviceScaleFactor: 2.8 })
  await page.setContent(`<style>${phoneStyle}
    #picture { display: flex; justify-content: space-between; width: 1400px; padding: 14px 40px 44px }
    .phone { padding: 10px; border-radius: 60px; background: #08080a; box-shadow: 0 0 0 1.5px #55585f, 0 18px 30px -12px rgb(0 0 0 / .4) }
  </style><div id="picture">${phones.map((one) => `<div class="phone">${one}</div>`).join('')}</div>`)
  await keep(page, `${name}-${time}`, 0.86)
  await page.close()
}

// The matrix that lays a screen onto four corners, clockwise from the top left
function laid([a, b, c, d]: [Corner, Corner, Corner, Corner]): string {
  const [dx1, dx2, dx3] = [b[0] - c[0], d[0] - c[0], a[0] - b[0] + c[0] - d[0]]
  const [dy1, dy2, dy3] = [b[1] - c[1], d[1] - c[1], a[1] - b[1] + c[1] - d[1]]
  const all = dx1 * dy2 - dx2 * dy1
  const [g, h] = [(dx3 * dy2 - dx2 * dy3) / all, (dx1 * dy3 - dx3 * dy1) / all]
  const [w, t] = [screenWidth, screenHeight]
  return `matrix3d(${[
    (b[0] - a[0] + g * b[0]) / w, (b[1] - a[1] + g * b[1]) / w, 0, g / w,
    (d[0] - a[0] + h * d[0]) / t, (d[1] - a[1] + h * d[1]) / t, 0, h / t,
    0, 0, 1, 0, a[0], a[1], 0, 1,
  ].join()})`
}

// The room that hardware/v2/render.py rendered, with the app on the three phones
async function home(browser: Browser, time: Time) {
  const base = join(root, 'hardware/v2/images')
  const places = JSON.parse(await readFile(join(base, 'home.json'), 'utf8')) as { size: Corner; screens: [Corner, Corner, Corner, Corner][] }
  const room = await readFile(join(base, time === 'day' ? 'home.jpg' : 'home-night.jpg'))
  const phones = await Promise.all(all({ night: { state: 'feeding' } }).map((one) => photograph(browser, one, time)))
  const [width, height] = places.size
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 2 })
  await page.setContent(`<style>${phoneStyle}
    #picture { position: relative; width: ${width}px; height: ${height}px; overflow: hidden; background: url(data:image/jpeg;base64,${room.toString('base64')}) 0 0 / 100% }
    .screen { position: absolute; left: 0; top: 0; transform-origin: 0 0; mix-blend-mode: ${time === 'day' ? 'normal' : 'screen'} }
    .screen::after { content: ''; position: absolute; inset: 0; background: linear-gradient(115deg, rgb(255 255 255 / ${time === 'day' ? 0.07 : 0.02}), transparent 45%) }
  </style><div id="picture">${phones.map((one, i) => one.replace('class="screen"', `class="screen" style="transform:${laid(places.screens[i]!)}"`)).join('')}</div>`)
  await keep(page, `home-${time}`, 0.88)
  await page.close()
}

// ---- The moving picture ----

const pace = 1000 / 20 // How long each frame of it stands
interface Film { frames: { at: number; src: string }[]; taps: { at: number; x: number; y: number }[]; long: number; top: string; foot: string }

// One phone while somebody uses it. Frames come as they're drawn, and only when something moves.
async function film(browser: Browser, look: Choices['look'], time: Time): Promise<Film> {
  const context = await browser.newContext({ viewport: { width: screenWidth, height: screenHeight }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })
  try {
    await context.addInitScript((kept) => localStorage.setItem('clover.choices', kept), JSON.stringify({ look, text: 'phone', hand: 'right', night: 'amber', clock: '12' }))
    const page = await context.newPage()
    await page.goto(`${demo}?state=usual&at=${times[time]}&days=78`)
    await page.addStyleTag({ content: ':root { --top: 54px !important; --bottom: 26px !important }' })
    await page.waitForFunction(() => document.querySelector('.app')?.firstElementChild)
    await page.waitForTimeout(2500)
    const cast = await context.newCDPSession(page)
    const frames: Film['frames'] = []
    const taps: Film['taps'] = []
    let from = 0
    cast.on('Page.screencastFrame', ({ data: jpeg, sessionId, metadata }) => {
      from ||= metadata.timestamp!
      frames.push({ at: (metadata.timestamp! - from) * 1000, src: `data:image/jpeg;base64,${jpeg}` })
      void cast.send('Page.screencastFrameAck', { sessionId })
    })
    await cast.send('Page.startScreencast', { format: 'jpeg', quality: 95, everyNthFrame: 1 })
    await page.waitForTimeout(900)
    for (const [name, rest] of [[/^Wet$/, 2600], [/^Breastfeed, start (left|right)/, 3300]] as const) {
      const button = page.getByRole('button', { name }).first()
      const box = (await button.boundingBox())!
      const [x, y] = [box.x + box.width / 2, box.y + box.height / 2]
      taps.push({ at: Date.now() - from * 1000, x, y })
      await page.waitForTimeout(260) // The finger is on its way.
      await page.touchscreen.tap(x, y)
      await page.waitForTimeout(rest)
    }
    await cast.send('Page.stopScreencast')
    return { frames, taps, long: Date.now() - from * 1000, top: look === 'hills' || time === 'night' ? '#fff' : '#120d0a', foot: time === 'night' || look === 'hills' ? '#fff' : '#120d0a' }
  } finally {
    await context.close()
  }
}

async function moving(browser: Browser, time: Time) {
  const films: Film[] = []
  for (const look of ['hills', 'bloom', 'blocks'] as const) films.push(await film(browser, look, time)) // One after the other, for a steady hand
  const page = await browser.newPage({ viewport: { width: 1420, height: 1000 }, deviceScaleFactor: 1 })
  const dim = time === 'night' ? '; opacity: .62' : ''
  await page.setContent(`<style>${phoneStyle}
    #picture { display: flex; justify-content: space-between; width: 1400px; padding: 14px 40px 24px }
    .phone { padding: 10px; border-radius: 60px; background: #08080a; box-shadow: 0 0 0 1.5px #55585f }
    .finger { position: absolute; width: 58px; height: 58px; margin: -29px; border-radius: 50%; background: rgb(${time === 'day' ? '40 40 48 / .34' : '255 214 170 / .3'}); box-shadow: 0 0 0 2px rgb(255 255 255 / .5) }
  </style><div id="picture">${films.map((one) => `<div class="phone"><div class="screen"><img><i class="finger"></i><div class="status" style="color:${one.top}${dim}"><span>${time === 'day' ? '2:10' : '3:10'}</span>${signs}</div><i class="island"></i><i class="bar" style="color:${one.foot}${dim}"></i></div></div>`).join('')}</div>`)
  const folder = await mkdtemp(join(tmpdir(), 'clover-film-'))
  const long = Math.min(...films.map((one) => one.long))
  const names: string[] = []
  await page.evaluate((films) => { (window as unknown as { films: unknown }).films = films }, films)
  for (let at = 0; at < long; at += pace) {
    await page.evaluate(async (at) => {
      const { films } = window as unknown as { films: Film[] }
      await Promise.all([...document.querySelectorAll('.screen')].map(async (screen, i) => {
        const { frames, taps } = films[i]!
        const frame = frames.findLast((one) => one.at <= at) ?? frames[0]!
        const image = screen.querySelector('img')!
        if (image.src !== frame.src) {
          image.src = frame.src
          await image.decode()
        }
        const tap = taps.findLast((one) => one.at <= at)
        const since = tap ? at - tap.at : Infinity
        const finger = screen.querySelector<HTMLElement>('.finger')!
        const there = Math.min(1, since / 200, Math.max(0, (760 - since) / 240))
        Object.assign(finger.style, { left: `${tap?.x ?? 0}px`, top: `${tap?.y ?? 0}px`, opacity: `${Math.max(0, there)}`, scale: `${since > 240 && since < 420 ? 0.82 : 1}` })
      }))
    }, at)
    const name = join(folder, `${String(names.length).padStart(4, '0')}.png`)
    await page.locator('#picture').screenshot({ omitBackground: true, path: name })
    names.push(name)
  }
  await page.close()
  const file = join(out, `tap-${time}.webp`)
  execFileSync('img2webp', ['-loop', '0', '-min_size', '-lossy', '-q', '88', '-m', '6', '-d', `${pace}`, ...names, '-o', file])
  await rm(folder, { recursive: true })
  console.log(`tap-${time}.webp  ${Math.round((await readFile(file)).length / 1024)} KB, ${names.length} frames, ${films.map((one) => one.frames.length).join(' ')} filmed`)
}

const wanted = process.argv.slice(2)
const browser = await chromium.launch()
try {
  for (const name of ['home', 'tap', ...Object.keys(rows)]) {
    if (wanted.length && !wanted.includes(name)) continue
    for (const time of ['day', 'night'] as const) await (name === 'home' ? home(browser, time) : name === 'tap' ? moving(browser, time) : row(browser, name, time))
  }
} finally {
  await browser.close()
}
