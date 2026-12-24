// A poster: a picture with its words on a sheet of paper, 390 units wide. It always has the colours of the day.
import { drawPaper } from '../../look/bloom.ts'
import type { Ctx } from '../../look/canvas.ts'
import { paints } from '../../look/hills.ts'
import { skyOver } from '../../look/range.ts'
import { allHere, type Drawing } from '../../look/plate.ts'
import { numberFont } from '../../look/weave.ts'
import type { LookName } from '../../ui/choices.ts'
import { reads } from '../../words/book.ts'
import { drawings, fontsReady, type Air, type Plated } from './plate.tsx'

export interface Poster extends Plated {
  look: LookName
  title: string
  name: string
  dates: string
  hours: string
  some: boolean // Not every day is in it.
}

const [serif, round] = ['\'Instrument Serif\', serif', 'Nunito, sans-serif']
const byDay: Air = { dusk: 0, night: 0, red: false, ground: '', label: `600 12px ${round}`, words: '#6e6258', ink: { slept: '#3d3a9e', fed: '#ff7f50', number: '#ffd24d', over: 'multiply' } }

const howTo = (s: Poster) => reads(s.look, s.rows, s.hours, s.some)
const whose = (s: Poster) => [s.name, s.dates].filter(Boolean).join(', ')

// As few lines as fit, and smaller letters only if two aren't enough. Of two lines, neither is much shorter than the other.
function setTitle(ctx: Ctx, words: string, font: (size: number) => string, size: number, width: number): { lines: string[]; size: number } {
  ctx.font = font(size)
  const lines: string[] = []
  const all = words.split(/\s+/)
  for (const word of all) {
    const longer = lines.length ? `${lines.at(-1)} ${word}` : word
    if (lines.length && ctx.measureText(longer).width <= width) lines[lines.length - 1] = longer
    else lines.push(word)
  }
  const wide = (some: string[]) => Math.max(...some.map((one) => ctx.measureText(one).width))
  const fits = lines.length < 3 && wide(lines) <= width
  if (fits && lines.length > 1) {
    const ways = all.slice(1).map((_, i) => [all.slice(0, i + 1).join(' '), all.slice(i + 1).join(' ')])
    return { lines: ways.reduce((best, one) => (wide(one) < wide(best) ? one : best)), size }
  }
  return fits || size < 12 ? { lines, size } : setTitle(ctx, words, font, size * 0.92, width)
}

type Set = (ctx: Ctx, s: Poster, high: number) => Drawing
const sheets: Record<LookName, Set> = {
  *hills(ctx, s, high) {
    const { lines, size } = setTitle(ctx, s.title, (px) => `400 ${px}px ${serif}`, 48, 338)
    const foot = 71 + (lines.length - 1) * size
    yield* drawings.hills(ctx, s, { x: 0, y: 0, w: 390, h: high, words: foot + 48 }, byDay, allHere)
    const dark = ctx.createLinearGradient(0, high * 0.9, 0, high)
    dark.addColorStop(0, 'transparent')
    dark.addColorStop(1, paints(skyOver(s.month)).ground)
    ctx.fillStyle = dark
    ctx.fillRect(0, high * 0.9, 390, high * 0.1)
    ctx.fillStyle = '#fff'
    ctx.font = `400 ${size}px ${serif}`
    lines.forEach((one, i) => ctx.fillText(one, 26, 71 + i * size))
    ctx.font = `400 15px ${serif}`
    ctx.fillText(s.name, 27.5, foot + 24)
    ctx.fillText(s.dates, 27.5, foot + 41)
    ctx.font = `400 12px ${serif}`
    ctx.fillText(howTo(s), 27.5, high - 15, 336)
  },
  *bloom(ctx, s, high) {
    drawPaper(ctx, 390, high, 10, byDay)
    const { lines, size } = setTitle(ctx, s.title, (px) => `700 ${px}px ${round}`, 25, 320)
    const top = high - 82 - (lines.length - 1) * size * 1.2
    yield* drawings.bloom(ctx, s, { x: 16, y: 20, w: 358, h: top - 20 - 34, words: 0 }, byDay, allHere)
    ctx.fillStyle = '#2d2520'
    ctx.textAlign = 'center'
    ctx.font = `700 ${size}px ${round}`
    lines.forEach((one, i) => ctx.fillText(one, 195, top + i * size * 1.2))
    ctx.fillStyle = '#6e6258'
    ctx.font = `600 10.4px ${round}`
    ctx.fillText(whose(s), 195, high - 59)
    ctx.font = `600 9px ${round}`
    ctx.fillText(howTo(s), 195, high - 24, 350)
  },
  *blocks(ctx, s, high) {
    ctx.fillStyle = '#fffaf1'
    ctx.fillRect(0, 0, 390, high)
    const { lines, size } = setTitle(ctx, s.title, (px) => `700 ${px}px ${numberFont}`, 37, 346)
    const top = high - 60 - (lines.length - 1) * size
    yield* drawings.blocks(ctx, s, { x: 22, y: 22, w: 346, h: top - size - 8 - 22, words: 0 }, byDay, allHere)
    ctx.fillStyle = '#1f1410'
    ctx.font = `700 ${size}px ${numberFont}`
    lines.forEach((one, i) => ctx.fillText(one, 21, top + i * size))
    ctx.font = `500 12px ${numberFont}`
    ctx.fillText(whose(s), 22, high - 38)
    ctx.fillText(howTo(s), 22, high - 20, 346)
  },
}

const fonts: Record<LookName, string[]> = {
  hills: [`400 40px ${serif}`], bloom: [`700 25px ${round}`, `600 10px ${round}`], blocks: [`700 condensed 40px ${numberFont}`, `700 37px ${numberFont}`, `500 12px ${numberFont}`],
}
export const posterFonts = (s: Poster) => fontsReady(s.title + whose(s) + howTo(s), ...fonts[s.look])
export function typeset(ctx: Ctx, s: Poster, width: number, ratio: number): Drawing {
  ctx.scale(width / 390, width / 390)
  return sheets[s.look](ctx, s, 390 * ratio)
}
