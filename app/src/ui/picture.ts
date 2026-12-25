// A canvas that's drawn again when something it shows has changed, and rests in between.
import { effect } from '@preact/signals'
import { useLayoutEffect, useRef } from 'preact/hooks'
import { Painter, still, type Ctx, type Moving } from '../look/canvas.ts'
import { night, time as light } from '../state.ts'
import { choices } from './choices.ts'

// Draws one picture, `time` milliseconds into its life
export type Paint = (ctx: Ctx, w: number, h: number, time: number) => Moving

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

// What's running breathes, unless it's night or the phone asks for stillness.
export const breathes = () => !night.value && !still()
export const breathAt = (time: number) => 0.5 - 0.5 * Math.cos((time / 3600) * Math.PI * 2)
