// How this phone shows Clover, and the flower that everyone knows its person by
import { useState } from 'preact/hooks'
import { clover, family, flowers, local, now, people, quiet } from '../../state.ts'
import { choices, choose, type Choices, type LookName } from '../../ui/choices.ts'
import { Choice } from '../../ui/kit.tsx'
import { Sheet } from '../../ui/sheet.tsx'
import { sentences } from '../../words/entries.ts'
import { exampleWords, lookWords } from '../../words/looks.ts'
import { itself, lookWord as words, nightWhy, nightWords, onlyHere, pages } from '../../words/settings.ts'
import { clock, clockTime } from '../../words/time.ts'
import { LookChooser } from '../join/looks.tsx'
import { Bed } from '../join/me.tsx'
import { light, mine } from '../join/save.ts'
import { edit } from './keep.ts'
import { Kept } from './line.tsx'

const nights = ['amber', 'red'] as const
const hands = ['left', 'right'] as const
const texts = ['phone', 'larger', 'largest'] as const

export function Look({ of = '' }: { of?: string }) {
  const [near, setNear] = useState<LookName>(choices.value.look ?? 'hills')
  const { night, hand, text, clock: hours } = choices.value
  const { quietStartMinute: from, quietEndMinute: to } = quiet.value
  const at = (twelve: boolean) => clockTime(now.value, { ...local.value, twelve })
  const clocks: Choices['clock'][] = ['phone', '12', '24']
  const person = mine.value
  return (
    <Sheet title={pages.look} kind="settings">
      <p class="aside">{itself}</p>
      <h3>{onlyHere}</h3>
      <p class="aside">{exampleWords.note}</p>
      <LookChooser near={setNear} />
      <p class="look-note"><b>{lookWords[near].name}</b> {lookWords[near].note}</p>
      <fieldset class="nights">
        <legend>{words.atNight}</legend>
        <div class="ways">
          {nights.map((one) => (
            <label key={one} data-night={one}>
              <input type="radio" name="night" checked={night === one} onChange={() => choose({ night: one })} />
              <b aria-hidden="true">{clock(now.value, local.value)}</b>{nightWords[one]}
            </label>
          ))}
        </div>
      </fieldset>
      <p class="aside">{nightWhy(from, to, clover.state.value.now?.room?.lux.quality === 'good', local.value)}</p>
      <Choice title={words.hand} options={hands.map((value) => ({ value, name: words.hands[value] }))} value={hand} onChange={(is) => choose({ hand: is })} />
      <p class="aside">{words.handWhy}</p>
      <Choice title={words.text} options={texts.map((value) => ({ value, name: words.texts[value] }))} value={text} onChange={(is) => choose({ text: is })} />
      <Choice title={words.clock} options={clocks.map((value) => ({ value, name: value === 'phone' ? words.asPhone : at(value === '12') }))} value={hours} onChange={(is) => choose({ clock: is })} />
      {person && (
        <section ref={(el) => { if (el && of === 'flower' && !el.dataset.seen) { el.dataset.seen = 'yes'; requestAnimationFrame(() => el.scrollIntoView({ block: 'end' })) } }}>
          <h3>{words.flower}</h3>
          <Bed title={words.flower} value={person} onPick={({ colour, shape }) => { void edit('flower', person.id, { colour, shape }); if (family.value.flowers) light(colour) }} />
          <p class="aside">{sentences(words.flowerWhy, flowers.value.length > 0 && words.glows, people.value.length > 1 && words.taken)}</p>
          <Kept of="flower" />
        </section>
      )}
    </Sheet>
  )
}
