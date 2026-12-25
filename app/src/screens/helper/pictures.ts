// The three facts as a picture: three ridges in Hills, and the three leaves of a clover in Bloom
import { civil } from '../../core/index.ts'
import { awakeSince, during, lastOf } from '../../day/log.ts'
import { ease, Moves } from '../../look/canvas.ts'
import { asleep, fading, feeding, here, local, night, now, time as light } from '../../state.ts'
import { choices } from '../../ui/choices.ts'
import { usePicture, type Paint } from '../../ui/picture.ts'
import type { Fact } from '../../words/helper.ts'
import { breathAt, breathes } from '../today/picture.tsx'
import { drawClover, type Leaf } from './clover.ts'
import { facts } from './hero.tsx'
import { drawRidges, type Line, type Ridge } from './ridges.ts'

// How many hours ago each of them was
function agoOf(is: Fact['is']): number | undefined {
  const { log, now: at } = here.value
  const then = is === 'fed' ? (during(log.feeds, at) ?? lastOf(log.feeds, at))?.at : is === 'changed' ? lastOf(log.diapers, at)?.at : asleep.value?.at ?? awakeSince(log, at)
  return then === undefined ? undefined : Math.max(0, at - then) / 3600
}
const hourNow = () => {
  const { hour, minute } = civil(now.value, local.value.zone)
  return hour + minute / 60
}

// Each line of the title and the facts, as it's written now. A box of letters is higher than they are.
function linesIn(hero: HTMLElement): Line[] {
  const top = hero.getBoundingClientRect().top, left = hero.getBoundingClientRect().left
  return [...hero.querySelectorAll('h1 > span, .lead, .big')].filter((one) => getComputedStyle(one.closest('h1') ?? one).clipPath === 'none').flatMap((one) => {
    const range = document.createRange()
    range.selectNodeContents(one)
    return [...range.getClientRects()].map((box) => ({ right: box.right - left, top: box.top - top + box.height * 0.15, bottom: box.bottom - top - box.height * 0.15 }))
  })
}

export function ridges(canvas: HTMLCanvasElement): Paint {
  const hero = canvas.parentElement!
  const [title, list] = ['h1', '.glance'].map((one) => hero.querySelector<HTMLElement>(one)!) as [HTMLElement, HTMLElement]
  const words = title.firstElementChild as HTMLElement
  const moves = new Moves()
  moves.go('rise', 0, 1, 1300, ease.out, 150)
  return (ctx, w, h, time) => {
    const breathing = !!feeding.value && breathes()
    drawRidges(ctx, {
      w, h, words: { right: title.offsetLeft + words.offsetLeft + words.offsetWidth, bottom: title.offsetTop + title.offsetHeight }, ground: list.offsetTop + list.offsetHeight, hour: hourNow(), said: linesIn(hero),
      night: moves.follow('night', night.value ? 1 : 0, time, fading.value), red: choices.value.night === 'red', rise: moves.at('rise', time, 1),
      ridges: facts.value.map(({ is }, i): Ridge => {
        const ago = agoOf(is)
        return {
          y: list.offsetTop + ((list.children[i] as HTMLElement | undefined)?.offsetTop ?? 0), ago: ago === undefined ? undefined : moves.follow(is, ago, time, 1100),
          high: is === 'slept' ? moves.follow('lies', asleep.value ? 0.1 : 1, time, 1400) : 1, breath: is === 'fed' && breathing ? breathAt(time) : 0,
        }
      }),
    })
    return moves.busy(time) || breathing
  }
}

// Which way the leaves point: up, and to either side
const turns = [0, 2.08, -2.08]

const tall = 1.92 // How high the whole clover is, in leaves

export function clover(canvas: HTMLCanvasElement): Paint {
  const hero = canvas.parentElement!
  const [title, list, dock] = ['h1', '.glance', '.dock'].map((one) => hero.querySelector<HTMLElement>(one)!) as [HTMLElement, HTMLElement, HTMLElement]
  // A leaf can't hold very large text. Then there are only the words, and the styles give each its colour.
  const plain = () => document.documentElement.dataset.size === 'large'
  const beside = () => canvas.offsetWidth < hero.offsetWidth - 40
  const moves = new Moves()
  facts.peek().forEach(({ is }, i) => moves.go(`open ${is}`, 0, 1, 700, ease.out, 120 + i * 130))
  const last = new Map<string, number | undefined>()
  return (ctx, w, h, time) => {
    const breathing = !!feeding.value && breathes()
    const high = list.offsetHeight
    const long = Math.min((w - 16) / 2.18, high / tall)
    const [x, y] = [w / 2, list.offsetTop + (high - long * tall) / 2 + long]
    const middle = (i: number) => long * (i ? 0.55 : 0.58)
    if (plain()) for (const words of list.children) words.removeAttribute('style')
    const leaves = plain() ? [] : facts.value.map(({ is }, i): Leaf => {
      const ago = agoOf(is)
      // It folds up and opens again when something new happens.
      const had = last.get(is)
      if (had !== undefined && ago !== undefined && ago < had - 0.05) moves.go(`open ${is}`, 0.25, 1, 620)
      last.set(is, ago)
      const turn = turns[i]!
      const words = list.children[i] as HTMLElement | undefined
      if (words) Object.assign(words.style, { left: `${x + Math.sin(turn) * middle(i) - list.offsetLeft}px`, top: `${y - Math.cos(turn) * middle(i) - list.offsetTop}px`, width: `${long * 0.96}px` })
      const fresh = ago === undefined ? 0 : is === 'slept' ? (asleep.value ? 1 : 0.2) : Math.exp(-ago / 2.4)
      return {
        is, x, y, long, turn, fresh: moves.follow(is, fresh, time, 700), open: moves.at(`open ${is}`, time, 1),
        breath: is === 'fed' && breathing ? breathAt(time) : 0,
      }
    })
    list.style.setProperty('--leaf', `${long}px`)
    drawClover(ctx, {
      w, h, top: title.offsetTop + title.offsetHeight - 2, dock: beside() ? h + 40 : dock.offsetTop - 14, at: hourNow(), leaves, red: choices.value.night === 'red',
      dusk: moves.follow('dusk', light.value === 'day' ? 0 : 1, time, fading.value), night: moves.follow('night', night.value ? 1 : 0, time, fading.value),
    })
    return moves.busy(time) || breathing
  }
}

export const useFacts = (make: (canvas: HTMLCanvasElement) => Paint) =>
  usePicture(make, { watch: () => [facts.value, asleep.value, Math.floor(now.value / 60)], beside: 'h1, .glance, .glance li' })
