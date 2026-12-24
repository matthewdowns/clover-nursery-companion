// What can be wrong with a screen, in words. Each looks at the page as it is now.
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import type { Page } from 'playwright-core'

const axe = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8')

// What sticks out sideways, words and buttons that are cut off, what's too small to read or to touch, what lies in the margins that a phone keeps
// for its camera and its round corners, and digits on a phone on its side that don't leave everything else in sight
export const misfits = (page: Page, within = '.app') => page.evaluate(async (within) => {
  const found = new Set<string>()
  // A page that has just opened takes no taps yet, and a sheet still comes up. Below it's asked what's in sight, and what a finger would touch.
  const moves = document.getAnimations().filter((one) => one instanceof CSSAnimation && /^(rest|lift)$/.test(one.animationName))
  for (const one of moves) one.finish()
  if (moves.length) await new Promise((drawn) => requestAnimationFrame(() => requestAnimationFrame(drawn))) // A photo may be next.
  const kept = (side: string) => parseFloat(getComputedStyle(document.documentElement).getPropertyValue(`--${side}`)) || 0
  const margins = ([
    ['left', 0, 0, kept('left'), innerHeight], ['right', innerWidth - kept('right'), 0, innerWidth, innerHeight],
    ['top', 0, 0, innerWidth, kept('top')], ['bottom', 0, innerHeight - kept('bottom'), innerWidth, innerHeight],
  ] as const).filter(([, left, top, right, bottom]) => right > left && bottom > top)
  const goesOn = (el: Element | null, up: boolean): boolean => !!el && ((/auto|scroll/.test(getComputedStyle(el).overflowY)
    && (up ? el.scrollTop : el.scrollHeight - el.clientHeight - el.scrollTop) > 4) || goesOn(el.parentElement, up))
  // What a box cuts off at its top or bottom, nobody can scroll to. A dialog lies on top of the page, and nothing around it cuts it. Where
  // there's no room for all facts in a line, the last ones wrap out of sight, but none of them may be seen in part.
  const cuts = (el: Element, top: number, bottom: number) => {
    for (let up = el.parentElement; up; up = up.parentElement) {
      const { overflowY, flexWrap } = getComputedStyle(up), edge = up.getBoundingClientRect()
      if (/auto|scroll/.test(overflowY)) return false
      if (overflowY !== 'visible' && (bottom > edge.bottom || top < edge.top)) return flexWrap !== 'wrap' || top < edge.bottom
      if (up instanceof HTMLDialogElement) return false
    }
    return false
  }
  // What a clip takes away from a word. A dot between two facts may go, where a line begins with it.
  const clips = (el: Element) => {
    const inset = /^inset\(([-\d.px ]+)\)$/.exec(getComputedStyle(el).clipPath)?.[1]?.split(' ').map(parseFloat) // In %, it hides a label from the eye alone.
    if (!inset) return
    const [top = 0, right = top, bottom = top, left = right] = inset, box = el.getBoundingClientRect(), one = document.createRange()
    const all = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
    for (let text = all.nextNode() as Text | null; text; text = all.nextNode() as Text | null) for (const { index } of text.data.matchAll(/[\p{L}\p{N}]/gu)) {
      one.setStart(text, index), one.setEnd(text, index + 1)
      const at = one.getBoundingClientRect(), [x, y] = [(at.left + at.right) / 2, (at.top + at.bottom) / 2]
      if (at.width && (x < box.left + left || x > box.right - right || y < box.top + top || y > box.bottom - bottom)) return text.data.slice(0, 40)
    }
  }
  for (const el of document.querySelectorAll<HTMLElement>(`${within} *`)) {
    const box = el.getBoundingClientRect(), style = getComputedStyle(el)
    if (box.width < 2 || style.visibility === 'hidden' || el.closest('.unseen, canvas, svg')) continue
    const words = el.childElementCount ? '' : el.textContent.trim().slice(0, 40)
    const lost = style.clipPath !== 'none' && clips(el)
    if (lost) found.add(`clipped: ${lost}`)
    const says = [...el.childNodes].map((one) => (one instanceof Text ? one.data : '')).join('').trim()
    let strip = el.parentElement // A row that scrolls sideways goes on past the edge, and shows it.
    while (strip && !(/auto|scroll/.test(getComputedStyle(strip).overflowX) && strip.scrollWidth > strip.clientWidth + 1)) strip = strip.parentElement
    if (!strip && (box.right > innerWidth + 1 || box.left < -1)) found.add(`sticks out: ${el.tagName}.${el.className} ${words}`)
    if (words && el.scrollWidth > el.clientWidth + 1 && style.overflowX !== 'visible' && el.clientWidth) found.add(`cut off: ${words}`)
    if (says && parseFloat(style.fontSize) < 12.9) found.add(`small text, ${style.fontSize}: ${says.slice(0, 40)}`)
    const taps = el.matches('button:enabled, a, input, select, textarea, [role=button]')
    // Pictures and colours may go into the margins, and the paper of a letter too. What scrolls passes through them.
    const range = document.createRange()
    range.selectNodeContents(el)
    // The letters themselves take about the middle half of a line.
    const letters = says ? [...range.getClientRects()].map(({ left, right, top, bottom, height }) => ({ left, right, top: top + height / 4, bottom: bottom - height / 4 })) : []
    const lines = taps ? [{ top: box.top + 2, bottom: box.bottom - 2 }] : letters
    if (style.opacity !== '0' && !el.closest('[inert], .leaving') && lines.some(({ top, bottom }) => cuts(el, top, bottom))) found.add(`cut by its box: ${words || el.ariaLabel || el.textContent.slice(0, 40) || el.id}`)
    for (const [side, left, top, right, bottom] of el.matches('textarea') ? [] : margins) for (const one of taps ? [box] : letters) {
      const [x, y, to, end] = [Math.max(one.left, left), Math.max(one.top, top), Math.min(one.right, right), Math.min(one.bottom, bottom)]
      if (to - x < 1 || end - y < 1 || (side === 'left' || side === 'right' ? strip : goesOn(el, side === 'top'))) continue
      const seen = document.elementFromPoint((x + to) / 2, (y + end) / 2)
      if (el.contains(seen) || (style.pointerEvents === 'none' && seen?.contains(el))) found.add(`in the ${side} margin: ${words || el.ariaLabel || el.textContent || el.id}`)
    }
    if (!taps || style.opacity === '0') continue
    // A ::before may give the finger more room than the words take.
    const more = getComputedStyle(el, '::before')
    const room = (side: 'left' | 'right' | 'top' | 'bottom') =>
      more.content !== 'none' && more.position === 'absolute' ? Math.max(0, -parseFloat(more[side]) || 0) : 0
    const row = (el.matches('input') && el.closest('label') || el).getBoundingClientRect() // A switch's whole row turns it.
    const wide = Math.max(box.width, row.width) + room('left') + room('right'), high = Math.max(box.height, row.height) + room('top') + room('bottom')
    if (wide < 43.5 || high < 43.5) found.add(`small to touch, ${Math.round(wide)} by ${Math.round(high)}: ${el.ariaLabel || el.textContent || el.id}`)
  }
  // A rule for something else of the same name would leave the page dim, with nothing on it.
  const sheet = [...document.querySelectorAll('.over:not(.leaving) > .sheet')].at(-1)
  if (sheet && !sheet.getClientRects().length) found.add(`doesn't show: ${sheet.className}`)
  // On its side, a phone shows all the digits, and what they're for, without scrolling. Measurements and a temperature have more below.
  if (innerHeight < 500 && sheet?.closest('[data-size=usual]')) {
    const end = (selector: string) => Math.max(0, ...[...sheet.querySelectorAll(selector)].map((el) => el.getBoundingClientRect().bottom))
    const beside = sheet.querySelector(':scope > .body:not(:has(.sizes, .reading)):has(> .digits-pad)')
    if (beside && beside.scrollHeight > beside.clientHeight + 1) found.add('scrolls beside the digits')
    if (end('.digits-pad:not([inert] *) button') > innerHeight) found.add('digits out of sight')
    if (end('.sizes button, .fever') > (sheet.querySelector(':scope > .foot')?.getBoundingClientRect().top ?? innerHeight) + 1) found.add('lies under Save')
  }
  return [...found]
}, within)

// What axe finds. It judges contrast only on plain colours.
export async function unfair(page: Page) {
  await page.addScriptTag({ content: axe })
  return page.evaluate(async () => {
    const { violations } = await (window as unknown as { axe: typeof import('axe-core') }).axe.run(document, { resultTypes: ['violations'] })
    return violations.map(({ id, nodes }) => {
      const { contrastRatio: ratio, fgColor: ink, bgColor: page } = nodes[0]?.any[0]?.data ?? {}
      return `${id}${ratio ? `, ${ratio} with ${ink} on ${page}` : ''}: ${nodes.slice(0, 3).map((one) => one.target.join(' ')).join(', ')}`
    })
  })
}

// What's still being made can move a page between two pictures of it. Then it's measured again.
export async function faint(page: Page, within = '.app') {
  const places = () => page.evaluate((within) => [...document.querySelectorAll(`${within} :is(.page, .sheet, .body, button)`)].map((one) => `${one.getBoundingClientRect().top} ${one.scrollHeight}`).join(), within)
  for (let tries = 0; ; tries++) {
    const before = await places(), found = await measured(page, within)
    if (tries > 3 || await places() === before) return found
  }
}

// Words that are hard to read on what's behind them, pictures too, which axe can't judge. A photo without the words
// shows what that is. Large letters may have less contrast, as in WCAG.
async function measured(page: Page, within: string) {
  // What goes on for as long as Clover is looking for something never ends by itself.
  await page.waitForFunction(() => document.getAnimations().every((one) => one.playState !== 'running' || one.effect?.getComputedTiming().iterations === Infinity))
  const words = await page.evaluate((within) => {
    const found: { text: string; ink: string; there: number; large: boolean; at: [number, number, number, number] }[] = []
    // Above a bar, what scrolls fades out. Words there can be brought up as long as there's more to scroll.
    const fades = [...document.querySelectorAll('.tabs, .foot')].flatMap((bar) => {
      const [fade, { top, left, right }] = [getComputedStyle(bar, '::before'), bar.getBoundingClientRect()]
      return fade.content !== 'none' && fade.display !== 'none' ? [{ from: top - parseFloat(fade.height), top, left, right }] : []
    })
    const goesOn = (el: Element | null): boolean => !!el && ((/auto|scroll/.test(getComputedStyle(el).overflowY) && el.scrollHeight - el.clientHeight - el.scrollTop > 4) || goesOn(el.parentElement))
    const all = document.createTreeWalker(document.querySelector(within)!, NodeFilter.SHOW_TEXT)
    for (let one = all.nextNode(); one; one = all.nextNode()) {
      const el = one.parentElement!, style = getComputedStyle(el), text = one.textContent!.trim()
      if (!text || style.visibility === 'hidden' || el.closest('.unseen, svg, :disabled')) continue
      let there = 1
      for (let up: Element | null = el; up; up = up.parentElement) there *= parseFloat(getComputedStyle(up).opacity)
      if (there < 0.05) continue
      const range = document.createRange()
      range.selectNodeContents(one)
      const size = parseFloat(style.fontSize), large = size >= 24 || (size >= 18.66 && parseInt(style.fontWeight) >= 700)
      let box: Element | null = el // On a large screen a sheet ends above the edge, and what scrolled out of it isn't there.
      while (box && getComputedStyle(box).overflowY === 'visible') box = box.parentElement
      const room = box?.getBoundingClientRect() ?? { top: 0, bottom: innerHeight }
      for (const { left, top, right, bottom } of range.getClientRects()) {
        const x = Math.max(0, left), y = Math.max(0, top), wide = Math.min(innerWidth, right) - x
        let high = Math.min(innerHeight, bottom) - y
        const bare = (down: number) => {
          const over = document.elementFromPoint(x + wide / 2, y + down)
          return !!over && (el.contains(over) || over.contains(el)) && y + down > room.top && y + down < room.bottom
        }
        if (wide <= 2 || high <= 2 || !bare(high / 2)) continue
        while (high > 2 && !bare(high - 1)) high-- // The tabs may lie over the lower part of it.
        if (fades.some((one) => y + high > one.from && top < one.top && left < one.right && right > one.left) && goesOn(el)) continue
        found.push({ text: text.slice(0, 40), ink: style.color, there, large, at: [x, y, wide, high] })
      }
    }
    return found
  }, within)
  const photo = async () => (await page.screenshot({ scale: 'css' })).toString('base64')
  const full = await photo()
  const hidden = await page.addStyleTag({ content: '*, *::before, *::after { color: transparent !important; -webkit-text-fill-color: transparent !important; text-shadow: none !important; transition: none !important; }' })
  const bare = await photo()
  await hidden.evaluate((one) => (one as Element).remove())
  return page.evaluate(async ({ words, full, bare }) => {
    const drawn = async (photo: string) => {
      const image = new Image()
      image.src = `data:image/png;base64,${photo}`
      await image.decode()
      const canvas = document.createElement('canvas')
      canvas.width = image.width
      canvas.height = image.height
      const ctx = canvas.getContext('2d', { willReadFrequently: true })!
      ctx.drawImage(image, 0, 0)
      return ctx
    }
    const [withWords, without] = [await drawn(full), await drawn(bare)]
    const light = (c: number[]) => {
      const [r = 0, g = 0, b = 0] = c.map((one) => (one <= 10.3 ? one / 3294.6 : ((one / 255 + 0.055) / 1.055) ** 2.4))
      return 0.2126 * r + 0.7152 * g + 0.0722 * b
    }
    const found = new Set<string>()
    const drop = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!
    for (const { text, ink, there, large, at } of words) {
      drop.clearRect(0, 0, 1, 1)
      drop.fillStyle = ink // Any way of writing a colour
      drop.fillRect(0, 0, 1, 1)
      const [r = 0, g = 0, b = 0, full = 0] = drop.getImageData(0, 0, 1, 1).data
      const a = (full / 255) * there
      // Only what's wholly inside: a frame beside it isn't behind it, and past the edge of the screen all is black.
      const place = at.map((one, i) => (i < 2 ? Math.ceil(one) : Math.floor(one))) as [number, number, number, number]
      const [{ data: letters }, { data }] = [withWords.getImageData(...place), without.getImageData(...place)]
      const seen: { ratio: number; back: string }[] = []
      const inked = (i: number) => Math.abs(letters[i]! - data[i]!) + Math.abs(letters[i + 1]! - data[i + 1]!) + Math.abs(letters[i + 2]! - data[i + 2]!) > 30
      const pixels = Array.from({ length: data.length / 4 }, (_, n) => n * 4)
      const glyphs = pixels.filter(inked)
      for (const i of glyphs.length > pixels.length / 50 ? glyphs : pixels) { // With no letters to be seen, all of it counts.
        const back = [data[i]!, data[i + 1]!, data[i + 2]!]
        const front = [r, g, b].map((one, n) => one * a + back[n]! * (1 - a))
        const [low, high] = [light(back), light(front)].sort((x, y) => x - y) as [number, number]
        seen.push({ ratio: (high + 0.05) / (low + 0.05), back: back.map((one) => one.toString(16).padStart(2, '0')).join('') })
      }
      // The odd pixel is a line or an edge that runs behind.
      const least = seen.sort((x, y) => x.ratio - y.ratio)[Math.floor(seen.length * 0.08)]
      if (least && least.ratio < (large ? 3 : 4.5) - 0.04) found.add(`hard to read, ${least.ratio.toFixed(2)} with ${ink} on #${least.back}: ${text}`)
    }
    return [...found]
  }, { words, full, bare })
}
