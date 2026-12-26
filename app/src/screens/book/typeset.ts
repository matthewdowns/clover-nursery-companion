// A poster: a picture with its words on a sheet of paper, 390 units wide. It always has the colours of the day, and the family's.
import { drawPaper } from '../../look/bloom.ts'
import type { Ctx } from '../../look/canvas.ts'
import { allHere, type Drawing } from '../../look/plate.ts'
import { family } from '../../state.ts'
import { reads } from '../../words/book.ts'
import { drawPlate, fontsReady, type Air, type Plated } from './plate.tsx'

export interface Poster extends Plated {
  title: string
  name: string
  dates: string
  span: number // How many whole days it's about. Those without anything aren't in it.
}

const round = 'Nunito, sans-serif'
const title = (size: number) => `700 ${size}px ${round}`
const byDay = (): Air => ({ dusk: 0, night: 0, red: false, colour: family.value.colour, label: `600 12px ${round}`, words: '#6e6258' })

const howTo = (s: Poster) => reads(s.span, s.days.length < s.span)
const whose = (s: Poster) => [s.name, s.dates].filter(Boolean).join(', ')

// As few lines as fit, and smaller letters only if two aren't enough. Of two lines, neither is much shorter than the other.
function setTitle(ctx: Ctx, words: string, size: number, width: number): { lines: string[]; size: number } {
  ctx.font = title(size)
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
  return fits || size < 12 ? { lines, size } : setTitle(ctx, words, size * 0.92, width)
}

export const posterFonts = (s: Poster) => fontsReady(s.title + whose(s) + howTo(s), `700 25px ${round}`, `600 10px ${round}`)
export function* typeset(ctx: Ctx, s: Poster, width: number, ratio: number): Drawing {
  ctx.scale(width / 390, width / 390)
  const high = 390 * ratio
  const light = byDay()
  drawPaper(ctx, 390, high, 10, light)
  const { lines, size } = setTitle(ctx, s.title, 25, 320)
  const top = high - 82 - (lines.length - 1) * size * 1.2
  yield* drawPlate(ctx, s, { x: 16, y: 20, w: 358, h: top - 20 - 34 }, light, allHere)
  ctx.fillStyle = '#2d2520'
  ctx.textAlign = 'center'
  ctx.font = title(size)
  lines.forEach((one, i) => ctx.fillText(one, 195, top + i * size * 1.2))
  ctx.fillStyle = '#6e6258'
  ctx.font = `600 10.4px ${round}`
  ctx.fillText(whose(s), 195, high - 59)
  ctx.font = `600 9px ${round}`
  ctx.fillText(howTo(s), 195, high - 24, 350)
}
