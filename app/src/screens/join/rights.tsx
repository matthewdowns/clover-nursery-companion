// What a helper can do, and for how long: as they're invited, and later on their own page
import { lineAt } from '../../day/line.ts'
import { clover, flowers, items, local, now } from '../../state.ts'
import { Choice, Field } from '../../ui/kit.tsx'
import { open } from '../../ui/route.ts'
import * as words from '../../words/join.ts'
import { clockTime } from '../../words/time.ts'
import { endOf, mays, type Length, type May } from './rules.ts'

export interface Wish {
  name: string
  may: May[]
  length?: Length // Without one, it ends when it did.
}
const lengthNames = Object.keys(words.lengths) as Length[]
export const endsAt = (length: Length) => endOf(length, lineAt(now.value, clover.zone.value).utc, clover.dayStart.value)

// `name` is whose they are, if that's known. Otherwise it's asked for first. `isIn` when this changes what they have.
export function Rights({ wish, onChange, name, isIn }: { wish: Wish; onChange: (wish: Wish) => void; name?: string | undefined; isIn?: boolean }) {
  const [sees, never] = words.helperSees(name ?? (wish.name.trim() || undefined), wish.may.includes('notes'))
  return (
    <>
      {!name && <Field name={words.helpersName} value={wish.name} most={40} onType={(name) => onChange({ ...wish, name })} first />}
      <fieldset class="choice">
        <legend>{words.canLog(name ?? wish.name.trim())}</legend>
        <div class="chips">
          {(Object.keys(mays) as May[]).filter((one) => one === 'lights' ? flowers.value.length : one === 'custom' ? items.value.length : true).map((one) => (
            <label key={one}>
              <input type="checkbox" checked={wish.may.includes(one)} onChange={(e) => onChange({ ...wish, may: e.currentTarget.checked ? [...wish.may, one] : wish.may.filter((is) => is !== one) })} />
              {words.mayWords[one]}
            </label>
          ))}
        </div>
      </fieldset>
      <p class="aside">{sees} <button class="word" onClick={() => open('settings/how')}>{words.careNotes}</button></p>
      <p class="aside">{never}</p>
      <Choice title={isIn ? words.howLongNow(name!) : words.howLong(name ?? wish.name.trim())} options={lengthNames.map((value) => ({ value, name: words.lengths[value](clockTime(endsAt('day')!, local.value)) }))} value={wish.length} onChange={(length) => onChange({ ...wish, length })} />
      <p class="aside">{words.everyDay(wish.length !== 'open')}</p>
    </>
  )
}
