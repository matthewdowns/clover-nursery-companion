// What can be wrong with a screen, in words. Each looks at the page as it is now.
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import type { Page } from 'playwright-core'

const axe = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8')

// What sticks out sideways, words and buttons that are cut off, what's too small to read or to touch, what lies in the margins that a phone keeps
// for its camera and its round corners, digits on a phone on its side that don't leave everything else in sight, and what goes on
// moving although the phone asks for less of it
export const misfits = (page: Page, within = '.app') => page.evaluate(async (within) => {
  const found = new Set<string>()
  // A page that has just opened takes no taps yet, and a sheet still comes up. Below it's asked what's in sight, and what a finger would touch.
  const moves = document.getAnimations().filter((one) => one instanceof CSSAnimation && /^(rest|lift)$/.test(one.animationName))
  for (const one of moves) one.finish()
  if (moves.length) await new Promise((drawn) => requestAnimationFrame(() => requestAnimationFrame(drawn))) // A photo may be next.
  for (const one of document.getAnimations()) if (one instanceof CSSAnimation && one.effect!.getComputedTiming().iterations === Infinity) found.add(`goes on moving: ${one.animationName}`)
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
    if (box.width < 2 || style.visibility === 'hidden' || el.closest('.unseen, .leaving, canvas, svg')) continue // A page that's going away slides out.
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
    let edge = el.parentElement!
    while (edge.parentElement && getComputedStyle(edge).overflowX !== 'clip') edge = edge.parentElement
    if (taps && !strip && box.right > edge.getBoundingClientRect().right + 1) found.add(`cut off: ${el.textContent.trim().slice(0, 40)}`)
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

// Buttons and fields without a name, or with one that another has too. Who hears the names, or says them, can't tell which is which.
export async function unnamed(page: Page): Promise<string[]> {
  await page.addScriptTag({ content: axe })
  return page.evaluate(() => {
    const { axe } = window as unknown as { axe: { setup(at: Element): void; teardown(): void; commons: { text: { accessibleText(of: Element): string } } } }
    const top = [...document.querySelectorAll('dialog[open]')].at(-1) ?? document.querySelector('.app')!
    const all = [...top.querySelectorAll<HTMLElement>('button, a[href], input, select, textarea, summary, [role=slider]')]
      .filter((el) => el.checkVisibility({ visibilityProperty: true }) && !el.closest('[inert], [aria-hidden=true]'))
    axe.setup(top)
    const names = all.map((el) => (el.matches('summary') ? el.textContent : axe.commons.text.accessibleText(el)).trim())
    axe.teardown()
    // With one of several choices, the group's name is said too.
    const group = (el: HTMLElement) => (el.matches('[type=radio]') ? el.closest('fieldset, [role=radiogroup]')?.querySelector('legend')?.textContent ?? '' : '')
    const known = new Set<string>(), found = new Set<string>()
    for (const [i, el] of all.entries()) {
      if (!names[i]) found.add(`no name: ${el.outerHTML.slice(0, 80)}`)
      const whole = `${group(el)} ${names[i]}`
      // What twins did together stands with each of them, and opens the same. So does the newest month, at the top of the Book too.
      if (known.has(whole) && !el.matches('.opens, .book .chips button')) found.add(`the same name twice: ${names[i]}`)
      known.add(whole)
    }
    return [...found]
  })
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
        const x = Math.max(0, left), wide = Math.min(innerWidth, right) - x
        let y = Math.max(0, top), high = Math.min(innerHeight, bottom) - y
        const bare = (down: number) => {
          const over = document.elementFromPoint(x + wide / 2, y + down)
          return !!over && (el.contains(over) || over.contains(el)) && y + down > room.top && y + down < room.bottom
        }
        if (wide <= 2 || high <= 2 || !bare(high / 2)) continue
        while (high > 2 && !bare(high - 1)) high-- // The tabs may lie over the lower part of it, and whose table it is over the upper one.
        while (high > 2 && !bare(1)) { y++; high-- }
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

// The contrast between two photos of one place, point by point
const between = (page: Page, photos: Buffer[]) => page.evaluate(async (photos) => {
  const [a, b] = await Promise.all(photos.map(async (photo) => {
    const image = new Image()
    image.src = `data:image/png;base64,${photo}`
    await image.decode()
    const canvas = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height })
    const ctx = canvas.getContext('2d')!
    ctx.drawImage(image, 0, 0)
    return ctx.getImageData(0, 0, image.width, image.height)
  }))
  const light = ({ data }: ImageData, i: number) => [0.2126, 0.7152, 0.0722].reduce((sum, part, n) => {
    const one = data[i * 4 + n]!
    return sum + part * (one <= 10.3 ? one / 3294.6 : ((one / 255 + 0.055) / 1.055) ** 2.4)
  }, 0.05)
  return { wide: a!.width, high: a!.height, ratios: Array.from({ length: a!.width * a!.height }, (_, i) => { const [x, y] = [light(a!, i), light(b!, i)]; return Math.max(x, y) / Math.min(x, y) }) }
}, photos.map((one) => one.toString('base64')))

export const tab = process.env.ENGINE === 'webkit' ? 'Alt+Tab' : 'Tab' // Safari's own Tab leaves out buttons.

// Goes through the page, or the sheet on top, with Tab. What's never reached, what's covered when it has the focus, and what
// doesn't show it: with 3 px all around, or under a field, in 3:1 with what's there without the focus. `known` are the kinds of
// buttons that were looked at before. Without it, nothing is looked at that closely.
export async function unseen(page: Page, known?: Set<string>) {
  const found = new Set<string>()
  const all = await page.evaluate(() => {
    for (const el of document.querySelectorAll<HTMLElement>('[data-stop]')) delete el.dataset.stop
    const top = [...document.querySelectorAll('dialog[open]')].at(-1) ?? document.querySelector('.app')!
    const stops = [...top.querySelectorAll<HTMLElement>('button:enabled, a[href], input:enabled:not([type=radio]), select, textarea, summary, [tabindex="0"]')]
      .filter((el) => el.getClientRects().length && el.tabIndex >= 0 && !el.closest('[inert], details:not([open]) > :not(summary)') && getComputedStyle(el).visibility !== 'hidden')
    for (const el of stops) el.dataset.stop = 'waits'
    return stops.length
  })
  for (let left = all + 40, gone = 0; left && gone < 2; left--) {
    await page.keyboard.press(tab)
    const at = await page.evaluate(async () => {
      await new Promise((done) => requestAnimationFrame(() => setTimeout(done))) // Safari scrolls to it a moment later.
      const el = document.activeElement as HTMLElement
      if (el === document.body) return undefined
      if (el.matches('dialog, [data-stop=here]')) return 'still' // Safari also stops at the sheet itself, and at each part of a date.
      if (el.dataset.stop === 'met') return 'again'
      for (const one of document.querySelectorAll<HTMLElement>('[data-stop=here]')) one.dataset.stop = 'met'
      el.dataset.stop = 'here'
      const named = (one: Element | null) => `${one?.tagName}.${one?.classList[0] ?? ''}`
      const field = el.matches('textarea, input:not([type=radio], [type=checkbox], [type=range], [type=file])')
      // The whole pill has the ring of the button that takes most of it, and a label that of what's in it.
      let { left, top, right, bottom } = ((el.matches('.main') && el.closest('.feed')) || (!field && el.closest('label')) || el).getBoundingClientRect()
      const knob = el.matches('.spell, [role=slider]') // It lies over an end.
      const cut = { left: knob, top: false, right: knob, bottom: el.matches('.sizes [aria-pressed=true]') } // The one that's typed has a line under it anyway.
      for (let up = el.parentElement; up; up = up.parentElement) {
        const box = up.getBoundingClientRect()
        if (!/auto|scroll/.test(getComputedStyle(up).overflow)) continue
        cut.left ||= left < box.left - 1; cut.top ||= top < box.top - 1; cut.right ||= right > box.right + 1; cut.bottom ||= bottom > box.bottom + 1
        ;[left, top, right, bottom] = [Math.max(left, box.left), Math.max(top, box.top), Math.min(right, box.right), Math.min(bottom, box.bottom)]
      }
      const over = (knob ? [.5] : [.25, .5, .75]).map((far) => document.elementFromPoint((left + right) / 2, top + far * (bottom - top))?.closest('.tabs, .foot, header, .ofwhom, .passing, .slot, .digits-pad')).find((one) => one && !one.contains(el))
      return {
        name: (el.ariaLabel || (el as HTMLInputElement).labels?.[0]?.textContent || el.textContent).trim().slice(0, 40), under: over ? named(over) : '', field, cut, left, top, right, bottom,
        kind: `${named(el)} in ${named(el.parentElement)} in ${named(el.parentElement!.parentElement)} ${(el as HTMLInputElement).type ?? ''}`,
      }
    })
    if (at === 'again') break
    if (at === 'still') continue
    if (!at) { gone++; continue }
    if (at.under) found.add(`${at.name} lies under ${at.under}`)
    if (!known || known.has(at.kind)) continue
    known.add(at.kind)
    const { width, height } = page.viewportSize()!
    const [x, y] = [Math.max(0, Math.floor(at.left - 9)), Math.max(0, Math.floor(at.top - 9))]
    const clip = { x, y, width: Math.min(width, Math.ceil(at.right + 9)) - x, height: Math.min(height, Math.ceil(at.bottom + 9)) - y }
    const look = async () => {
      const focused = await page.screenshot({ clip, scale: 'css' })
      const plain = await page.addStyleTag({ content: '*, ::before, ::after { outline-color: transparent !important; } :focus-visible { box-shadow: none !important; } :is(input, textarea):focus { border-color: transparent !important; }' })
      const { wide, high, ratios } = await between(page, [focused, await page.screenshot({ clip, scale: 'css' })])
      await plain.evaluate((one) => (one as Element).remove())
      const changed = (x: number, y: number) => (ratios[y * wide + x] ?? 0) >= 2.95
      const [columns, rows] = [Array.from({ length: wide }, (_, x) => x), Array.from({ length: high }, (_, y) => y)]
      const [across, down] = [columns.filter((x) => rows.some((y) => changed(x, y))), rows.filter((y) => columns.some((x) => changed(x, y)))]
      const [from, to, first, last] = [across[0] ?? 0, across.at(-1) ?? 0, down[0] ?? 0, down.at(-1) ?? 0]
      // How thick the line is on one side, from where it begins inwards, at most places in the middle of that side
      const thick = (start: number, end: number, is: (along: number, into: number) => boolean) => {
        const places = Array.from({ length: 9 }, (_, i) => Math.round(start + (end - start) * (0.42 + i * 0.02)))
        return places.map((along) => [0, 1, 2, 3, 4, 5, 6, 7, 8].filter((into) => is(along, into)).length).sort((a, b) => a - b)[4]!
      }
      const sides = {
        top: thick(from, to, (x, into) => changed(x, first + into)), bottom: thick(from, to, (x, into) => changed(x, last - into)),
        left: thick(first, last, (y, into) => changed(from + into, y)), right: thick(first, last, (y, into) => changed(to - into, y)),
      }
      // A line lies between the points of the screen as often as not, and then it's 2 full ones and two halves.
      const missing = at.field && Math.max(sides.top, sides.bottom) > 1 ? [] : (['top', 'bottom', 'left', 'right'] as const).filter((side) => !at.cut[side] && sides[side] < 2)
      const small = to - from < (at.right - at.left) * 0.4 || (!at.field && last - first < (at.bottom - at.top) * 0.4)
      return missing.length || small ? `${at.name} (${at.kind}) doesn't show the focus${small ? `, ${to - from} by ${last - first} px` : ''}: ${missing.map((side) => `${side} ${sides[side]} px`).join(', ')}` : ''
    }
    // A picture behind it may still have been drawing itself.
    const wrong = await look() && (await page.waitForTimeout(500), await look())
    if (wrong) found.add(wrong)
  }
  for (const name of await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('[data-stop=waits]')].map((el) => el.ariaLabel || el.textContent.trim() || el.id))) found.add(`${name.slice(0, 40)} is never reached`)
  return [...found]
}

// What's chosen or on and doesn't look it: nothing there changes in 3:1 when it isn't chosen. `known` are the kinds of things seen before.
export async function unmarked(page: Page, known = new Set<string>()) {
  const found: string[] = []
  await page.addStyleTag({ content: '*, ::before, ::after { transition: none !important; animation: none !important }' })
  const all = await page.evaluateHandle(() => [...([...document.querySelectorAll('dialog[open]')].at(-1) ?? document.querySelector('.app')!).querySelectorAll<HTMLElement>('[aria-pressed=true], [aria-checked=true], [aria-current], input:checked')]
    .filter((el) => (el.closest('label') ?? el).checkVisibility({ visibilityProperty: true })))
  const count = await all.evaluate((all) => all.length)
  for (let i = 0; i < count; i++) {
    const it = await all.evaluate((all, i) => {
      const el = all[i]!, shown = el.closest('label') ?? el
      shown.scrollIntoView({ block: 'center', inline: 'center' })
      const { x, y, width, height } = shown.getBoundingClientRect()
      const box = { x: Math.max(0, x - 6), y: Math.max(0, y - 6), width: Math.min(innerWidth, x + width + 6) - Math.max(0, x - 6), height: Math.min(innerHeight, y + height + 6) - Math.max(0, y - 6) }
      const kind = (one: Element) => `${one.localName}.${one.className}`
      return { box, kind: `${kind(shown)} in ${kind(shown.parentElement!)}`, name: (shown.textContent || shown.ariaLabel || '').replace(/\s+/g, ' ').trim().slice(0, 40) }
    }, i)
    if (known.has(it.kind) || it.box.width < 9 || it.box.height < 9) continue
    known.add(it.kind)
    const choose = (on: boolean) => all.evaluate((all, [i, on]) => {
      const el = all[i as number]!
      if (el instanceof HTMLInputElement) el.checked = on as boolean
      else if (el.ariaCurrent || !el.ariaPressed && !el.ariaChecked) el.ariaCurrent = on ? 'page' : null
      else el[el.ariaPressed ? 'ariaPressed' : 'ariaChecked'] = String(on)
      return new Promise((done) => requestAnimationFrame(done))
    }, [i, on] as const)
    const looks = async () => {
      const photos = [await page.screenshot({ clip: it.box, scale: 'css' })]
      await choose(false)
      photos.push(await page.screenshot({ clip: it.box, scale: 'css' }))
      await choose(true)
      return (await between(page, photos)).ratios.filter((ratio) => ratio >= 2.7).length >= 40 // A wet diaper's green has 3 with the sheet, and a little less with the others.
    }
    if (!await looks() && !await looks()) found.push(`doesn't look chosen: ${it.kind} "${it.name}"`) // The page itself may have put it right in between.
  }
  return found
}

// With more contrast, buttons that have a ground of their own but no edge. A list's rows and a picture's parts have the edge of the whole.
export const edgeless = (page: Page) => page.evaluate(() => {
  const top = [...document.querySelectorAll('dialog[open]')].at(-1) ?? document.querySelector('.app')!
  return [...top.querySelectorAll('a[href], button:enabled:not(li.slept *, .rows *, .bed *, .hold *, .proof, .feed > .main)')].filter((one) => {
    const { backgroundColor, borderTopStyle } = getComputedStyle(one)
    return one.checkVisibility() && borderTopStyle === 'none' && !/[,/] 0\)$/.test(backgroundColor)
  }).map((one) => `has no edge: ${one.className} "${one.textContent.trim().slice(0, 40)}"`)
})

// A main button that can't act yet, and doesn't say why in words of its own
export const silent = (page: Page): Promise<string[]> => page.evaluate(() => {
  const top = [...document.querySelectorAll('dialog[open]')].at(-1) ?? document.querySelector('.app')!
  return [...top.querySelectorAll<HTMLElement>(':is(.wide, .next, .foot button, .answers button):disabled')]
    // The line above the kinds in "Add several entries" says it for all of them, and a flower on the wall has its own.
    .filter((one) => one.getClientRects().length && !one.matches('.bud') && !(one.closest('.palette') ? top.querySelector('.there p') : one.querySelector('.lacks'))?.textContent.trim()).map((one) => `“${one.textContent}” can’t be tapped and doesn’t say why`)
})
