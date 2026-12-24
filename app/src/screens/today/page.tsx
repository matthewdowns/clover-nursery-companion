// What Hills and Bloom have in common: the picture with words on it, the slot, and the buttons
import type { ComponentChildren, RefObject } from 'preact'
import { shelved } from '../../children.ts'
import { expecting } from '../../state.ts'
import { places } from '../../words/frame.ts'
import { Corners, Room } from './corners.tsx'
import { Dock } from './dock.tsx'
import { Key, LookBack, type Look } from './picture.tsx'
import { Shelves } from './shelves.tsx'
import { Slot } from './slot.tsx'
import { WaitingDock } from './waiting.tsx'

interface PageProps extends Look {
  canvas: RefObject<HTMLCanvasElement | null>
  corner?: ComponentChildren // Beside the room, where each child has a shelf and the names stand there
  children: ComponentChildren
}
export const Page = ({ canvas, corner, children, ...look }: PageProps) => (
  <section aria-label={places.today} class={shelved.value ? 'page today shelved' : 'page today'}>
    <canvas ref={canvas} aria-hidden="true" />
    <div class="picture">
      {shelved.value ? <header>{corner}<Room /></header> : <Corners />}
      <Key />
      {children}
      {!expecting.value && <LookBack {...look} />}
    </div>
    <Slot />
    {shelved.value ? <Shelves /> : expecting.value ? <WaitingDock /> : <Dock />}
  </section>
)
