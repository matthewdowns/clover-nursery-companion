// The family's color: each choice with what the app is made of in it. A tap changes it on every phone.
import { useId, useState } from 'preact/hooks'
import { familyColours, type FamilyColour } from '../../core/index.ts'
import { toned } from '../../look/family.ts'
import { family, time } from '../../state.ts'
import { choices } from '../../ui/choices.ts'
import { Icon } from '../../ui/icons.tsx'
import { Card } from '../../ui/kit.tsx'
import { Sheet } from '../../ui/sheet.tsx'
import { colorNames, colorSay, colorWhy, pages, putBack } from '../../words/settings.ts'
import { share } from './keep.ts'
import { Kept } from './line.tsx'

// Clay, a petal and a button, as terracotta has them in the styles. Whoever picks at night sees them as in the evening.
const parts = { day: ['#d7a38b', '#ffcfae', '#bb4c27'], evening: ['#5a392c', '#c9764f', '#f0986c'] }

const Swatch = ({ colour }: { colour: FamilyColour }) => {
  const [clay, petal, button] = parts[time.value === 'day' ? 'day' : 'evening'].map((one) => toned(one, colour))
  return (
    <svg viewBox="0 0 72 48" width="72" height="48" aria-hidden="true">
      <rect width="72" height="48" rx="14" fill={clay} />
      {[0, 60, 120, 180, 240, 300].map((by) => <ellipse key={by} cx="20" cy="15.5" rx="4.6" ry="7.5" fill={petal} transform={`rotate(${by} 20 24)`} />)}
      <rect x="38" y="16" width="26" height="16" rx="8" fill={button} />
    </svg>
  )
}

export function FamilyColor() {
  const name = useId()
  const is = family.value.colour
  const [was, setWas] = useState<FamilyColour>()
  const pick = (colour: FamilyColour, before?: FamilyColour) => {
    setWas(before)
    void share('color', 'family', { colour })
  }
  return (
    <Sheet page title={pages.color} kind="settings">
      <Card>
        <fieldset class="choice tones">
          <legend class="unseen">{pages.color}</legend>
          {familyColours.map((one) => (
            <label key={one} class="row">
              <input type="radio" name={name} value={one} checked={one === is} onChange={() => pick(one, is)} />
              <Swatch colour={one} />
              <span class="name">{colorNames[one]}</span>
              <span class="tick"><Icon name="check" size={18} width={3} /></span>
            </label>
          ))}
        </fieldset>
      </Card>
      {was && was !== is && <p class="undo"><span>{colorSay(is)}</span> <button class="word" onClick={() => pick(was)}>{putBack}</button></p>}
      <Kept of="color" />
      <p class="note">{colorWhy(choices.value.night)}</p>
    </Sheet>
  )
}
