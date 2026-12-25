// What's behind the words: the app's own wall and clay, as wide as the window, in the light that the phone has
import { drawRoom, edgesAt } from '../../app/src/look/bloom.ts'
import { Painter } from '../../app/src/look/canvas.ts'
import { redden } from '../../app/src/look/ink.ts'

// Where the phone stands beside the words, and can be used. As in style.css
export const beside = matchMedia('(min-width: 47.5em) and (min-height: 30em)')

export function picture(canvas: HTMLCanvasElement) {
  const page = document.documentElement
  const [lead, pick, phone] = ['.lead', '.pick', '.phone'].map((one) => document.querySelector(one)!) as [Element, Element, Element]
  let hour = 14.2 // On the phone's clock

  const painter = new Painter(canvas, (ctx, w, h) => {
    const { time, amber } = page.dataset
    const night = time === 'night' ? 1 : 0
    const room = { at: hour, dusk: time === 'day' ? 0 : 1 }
    page.style.setProperty('--floor', night ? '#000' : edgesAt(room)[1])

    // On a large screen the drawing is larger, and not only wider.
    const zoom = Math.max(1, w / 1500)
    ctx.scale(zoom, zoom)
    ;[w, h] = [w / zoom, h / zoom]
    const top = canvas.getBoundingClientRect().top
    const [words, choices, frame] = [lead, pick, phone].map((one) => {
      const { left, right, top: from, bottom } = one.getBoundingClientRect()
      return { left: left / zoom, right: right / zoom, top: (from - top) / zoom, bottom: (bottom - top) / zoom }
    }) as [Edges, Edges, Edges]
    // The clay begins above the choices, or behind the phone where that stands below them.
    const dock = beside.matches ? choices.top - 18 : frame.top + (frame.bottom - frame.top) * 0.55 + 8
    drawRoom(ctx, { ...room, w, h, night, dock, top: h * 2 })
    // The phone stands in the arch.
    const middle = (frame.left + frame.right) / 2
    const wide = 2 * (beside.matches ? middle - words.right - 14 : Math.min(middle - 14, (frame.right - frame.left) * 0.66))
    ctx.save()
    ctx.translate(middle - wide / 2, 0)
    ctx.beginPath()
    ctx.rect(-60, 0, wide + 120, dock)
    ctx.clip()
    drawRoom(ctx, { ...room, w: wide, h, night, dock, top: frame.top - wide * 0.13 })
    ctx.restore()
    if (amber === 'red') redden(ctx, w, h, night)
    return false
  })
  new ResizeObserver(() => painter.draw()).observe(canvas)

  return (now: number) => {
    hour = now
    painter.draw()
  }
}
interface Edges { left: number; right: number; top: number; bottom: number }
