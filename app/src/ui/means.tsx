// What the marks in a picture of days mean, each drawn as the picture draws it. A screen reader hears the days themselves.
import type { Kind } from '../core/index.ts'
import { look, off } from '../state.ts'
import { marks } from '../words/days.ts'

const drawnFor: Partial<Record<string, readonly Kind[]>> = { awake: ['sleep'], slept: ['sleep'], fed: ['breast', 'bottle', 'tube'] }

// `each` says what stands for a day. There the hours don't matter. `span` says which days are in view.
export const Means = ({ each, span }: { each?: string; span?: string }) => (
  <div class="means" aria-hidden="true">
    {each && <span class="perday">{each}</span>}
    {marks[look.value].filter(([mark]) => (mark === 'noon' ? !each : !drawnFor[mark]?.every((kind) => off.value.has(kind)))).map(([mark, words]) => <span key={mark} class={mark}>{words}</span>)}
    {span && <span class="span">{span}</span>}
  </div>
)
