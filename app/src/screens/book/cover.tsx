// The cover: a name, the day they came, and for whom the Book is. Their first whole day is stamped into the cloth.
import { useEffect, useRef, useState } from 'preact/hooks'
import { drawBouquet } from '../../look/bouquet.ts'
import { grain, type Ctx } from '../../look/canvas.ts'
import { allHere, wholly, type PlateDay } from '../../look/plate.ts'
import { drawRidge } from '../../look/range.ts'
import { drawWeave } from '../../look/weave.ts'
import { child, family, local, look, time } from '../../state.ts'
import { choices, type LookName } from '../../ui/choices.ts'
import { open } from '../../ui/route.ts'
import { addThings, book } from '../../words/book.ts'
import { hoursOf } from '../../words/days.ts'
import { fullDate } from '../../words/time.ts'
import { dayOf } from '../days/model.ts'
import { isNew, months } from './months.ts'
import { useStretches } from './read.ts'
import type { Numbered } from './stretch.ts'

interface Cloth { spine: number; w: number; top: number; h: number; foil: string; cloth: string; fed: string } // The room between the name and the date
export const stamps: Record<LookName, (ctx: Ctx, day: PlateDay, cloth: Cloth) => void> = {
  hills: (ctx, day, { spine, w, top, h, foil }) => drawRidge(ctx, day, { x: spine, w: w - spine, base: top + h * 0.7, tall: h * 0.62, foil }),
  bloom: (ctx, day, { spine, w, top, h, foil, cloth }) => wholly(drawBouquet(ctx, { x: (w + spine) / 2, y: top + h / 2, wide: Math.min(w - spine - 40, h - 20), light: { dusk: 0, night: 0, red: false }, month: 1, days: [day], come: allHere, foil: [foil, cloth] })),
  blocks: (ctx, day, { spine, w, top, h, foil, fed }) => wholly(drawWeave(ctx, { x: spine, y: top + h / 2 - 40, w: w - spine, h: 80, rows: 1, number: '', days: [day], come: allHere, ink: { slept: foil, fed, number: '', over: 'multiply' } })),
}

// The first day that was logged from morning to morning. It's in the oldest month, unless Clover came later.
export function useFirstDay(): Numbered | undefined {
  const [at, setAt] = useState(1)
  const month = months.value.at(-at)
  const [stretch] = useStretches(month ? [month] : [])
  useEffect(() => { if (stretch && !stretch.days.length && at < months.value.length) setAt(at + 1) }, [stretch])
  return stretch?.days[1] ?? stretch?.days[0]
}

export const longest = (name: string) => Math.max(...name.split(/[\s-]/).map((one) => one.length)) // The letters in its longest word

export function Cover({ day }: { day: PlateDay | undefined }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const { name = '' } = child.value ?? {}
  const { dedication } = family.value
  const [latest, first] = [months.value[0], months.value.at(-1)]
  useEffect(() => {
    const el = canvas.current!
    const sized = new ResizeObserver(() => {
      const [w, high, scale] = [el.offsetWidth, el.offsetHeight, Math.min(3, devicePixelRatio)]
      el.width = Math.round(w * scale)
      el.height = Math.round(high * scale)
      const ctx = el.getContext('2d')!
      const style = getComputedStyle(el)
      const [cloth, foil, fed, spine] = ['--cloth', '--foil', '--fed', '--spine'].map((one) => style.getPropertyValue(one).trim()) as [string, string, string, string]
      const [title, date] = [...el.parentElement!.children].slice(1) as [HTMLElement, HTMLElement]
      const top = title.offsetTop + title.offsetHeight
      ctx.scale(scale, scale)
      ctx.fillStyle = cloth
      ctx.fillRect(0, 0, w, high)
      if (day) stamps[look.value](ctx, day, { spine: parseFloat(spine), w, top, h: date.offsetTop - top, foil, cloth, fed })
      if (time.value !== 'night') grain(ctx, w, high, 0.09)
    })
    sized.observe(el)
    return () => sized.disconnect()
  }, [day, look.value, time.value, choices.value.night, name])
  const called = name || book.baby
  const edit = () => open('cover')
  return (
    <>
      <div class="cover" style={{ '--long': longest(called) }}>
        <canvas ref={canvas} aria-hidden="true" />
        <h1><button onClick={edit}>{called}</button></h1>
        {first && <p>{book.born(fullDate(dayOf(first.from).from + 43200, local.value))}</p>}
        <p class="for">{dedication || book.dedicate}</p>
      </div>
      {day && <p class="oncover">{book.shows(look.value, hoursOf(dayOf(first!.from), local.value))}</p>}
      {isNew.value && <p class="oncover">{book.comes}</p>}
      <div class="chips">
        {latest && <button onClick={() => open(`month/${latest.n}`)}>{addThings(true)}</button>}
        <button onClick={edit}>{first ? book.orPrint : book.editCover}</button>
      </div>
    </>
  )
}
