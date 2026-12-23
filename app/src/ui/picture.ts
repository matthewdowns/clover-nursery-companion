// A canvas that's drawn again when something it shows has changed, and rests in between.
import { effect } from '@preact/signals'
import { useLayoutEffect, useRef } from 'preact/hooks'
import { Painter, type Ctx } from '../look/canvas.ts'
import { time as light } from '../state.ts'
import { choices } from './choices.ts'

// Draws one picture, `time` milliseconds into its life. True while something still moves.
export type Paint = (ctx: Ctx, w: number, h: number, time: number) => boolean

interface Follow {
  watch: () => unknown // Reads each signal the picture depends on.
  beside?: string // Neighbours whose size it depends on too
}

// `make` runs once for each canvas. What it keeps between pictures lives in there.
export function usePicture(make: (canvas: HTMLCanvasElement) => Paint, { watch, beside }: Follow) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useLayoutEffect(() => {
    const painter = new Painter(canvas.current!, make(canvas.current!))
    const stop = effect(() => {
      void [watch(), light.value, choices.value]
      painter.kick()
    })
    painter.draw()
    const sized = new ResizeObserver(painter.kick)
    for (const one of [canvas.current!, ...(beside ? canvas.current!.parentElement!.querySelectorAll(beside) : [])]) sized.observe(one)
    document.fonts.addEventListener('loadingdone', painter.kick)
    return () => {
      stop()
      sized.disconnect()
      document.fonts.removeEventListener('loadingdone', painter.kick)
      painter.stop()
    }
  }, [])
  return canvas
}
