import { effect } from '@preact/signals'
import { render } from 'preact'
import { useLayoutEffect, useRef } from 'preact/hooks'
import { Mark } from '../../app/src/ui/flowers.tsx'
import { begin } from './flow.ts'
import { paint, type Scene } from './picture.ts'
import { canServe } from './port.ts'
import { Now } from './screens.tsx'
import { placeOf, view, written } from './state.ts'
import { places, placeWords } from './words.ts'

// What time it is on the hills. The sun has the whole of the writing to come up.
const hours = [5.6, 5.9, 7.5, 7.7, 7.85, 7.95]
function scene(): Pick<Scene, 'hour' | 'sun' | 'done'> {
  const now = view.value
  const done = placeOf(now)
  if (now.at === 'writing') return { hour: 5.9 + 1.6 * written.value.part, sun: written.value.part, done }
  if (now.at === 'waking' && done === 1) return { hour: 7.5, sun: 1, done }
  return { hour: hours[done]!, sun: done < 2 ? 0 : 0.8 + done * 0.2, done }
}

function Land() {
  const canvas = useRef<HTMLCanvasElement>(null)
  useLayoutEffect(() => {
    const [own, way, main] = [canvas.current!, document.querySelector<HTMLElement>('.way')!, document.querySelector('main')!]
    const painter = paint(own, () => {
      const end = (which: string) => Math.max(...[...main.querySelectorAll(which)].map((one) => one.getBoundingClientRect().bottom))
      const floor = own.offsetHeight - way.offsetHeight
      const { hour, sun, done } = scene()
      const { right, width } = main.getBoundingClientRect()
      const { paddingRight, columnGap } = getComputedStyle(main)
      const [edge, gap] = [parseFloat(paddingRight), parseFloat(columnGap)]
      return {
        hour, sun, floor,
        done: way.getBoundingClientRect().top < floor + 8 ? done : 0, // The lights wait until their names are in view.
        words: end('.words, .doing p') + 24,
        beside: right - edge - Math.min(480, (width - 2 * edge - gap) / 2.1),
        clear: [end(':scope > :not(.doing)'), main.querySelector('.doing')?.getBoundingClientRect().top ?? floor],
      }
    })
    const stop = effect(() => {
      scene()
      painter.kick()
    })
    painter.draw()
    const sized = new ResizeObserver(painter.kick)
    sized.observe(own)
    const said = new MutationObserver(painter.kick)
    said.observe(main, { childList: true, subtree: true })
    addEventListener('scroll', painter.kick, { passive: true })
    return () => {
      stop()
      sized.disconnect()
      said.disconnect()
      removeEventListener('scroll', painter.kick)
      painter.stop()
    }
  }, [])
  return <canvas ref={canvas} aria-hidden="true" />
}

function Page() {
  const done = placeOf(view.value)
  return (
    <>
      <Land />
      <header><Mark /> Clover</header>
      <main data-at={view.value.at}><Now /></main>
      <footer>
        <ol class="way" aria-label={placeWords(Math.min(done + 1, places.length), places.length)}>
          {places.map((place, i) => <li key={place} data-done={i < done} aria-current={i === done ? 'step' : undefined}>{place}</li>)}
        </ol>
      </footer>
    </>
  )
}

render(<Page />, document.body)
if (canServe()) void begin()
