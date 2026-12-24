// The sheet `sibling`, for another child, and the sheet `marks`, for telling two of them apart
import { useState } from 'preact/hooks'
import { addChild, changeChild, nameOfChild } from '../../children.ts'
import { longestMark } from '../../core/index.ts'
import { alike, closeTo } from '../../day/children.ts'
import { children, now } from '../../state.ts'
import { Choice, Field } from '../../ui/kit.tsx'
import { shut, swap } from '../../ui/route.ts'
import { Sheet } from '../../ui/sheet.tsx'
import * as words from '../../words/children.ts'
import { due as dueWord, born as bornWord, whatDay } from '../../words/join.ts'
import { Calendar, dayInWords, dayOf } from './day.tsx'

export function Sibling() {
  const today = dayOf(now.value)
  const [is, setIs] = useState<'here' | 'waiting'>('here')
  const [name, setName] = useState('')
  // A twin whom nobody wrote down yet has the same day as the other one.
  const [born, setBorn] = useState(() => children.value.find((one) => closeTo(one.born, today))?.born ?? '')
  const [due, setDue] = useState('')
  const [asks, setAsks] = useState(false)
  const save = () => {
    if (is === 'here' && !born) return setAsks(true)
    void addChild({ name: name.trim(), born: is === 'here' ? born : null, due: is === 'here' ? null : due || null })
    if (is === 'here' && children.value.some((one) => closeTo(one.born, born))) swap('marks')
    else shut()
  }
  const day = is === 'here' ? born : due
  const letters = String((name || words.nameIs).length)
  return (
    <Sheet title={words.another} kind="birth" foot={<button class="wide chief" onClick={save}>{words.addThem(name.trim())}</button>}>
      <Choice options={[{ value: 'here', name: words.theyAre.here }, { value: 'waiting', name: words.theyAre.waiting }]} value={is} onChange={setIs} />
      <div class="announced">
        <input class="blank" value={name} aria-label={words.nameIs} placeholder={words.nameIs} maxLength={40} autoComplete="off" autoCorrect="off" autoCapitalize="words" enterKeyHint="done" spellcheck={false} style={{ '--letters': letters }} onInput={(e) => setName(e.currentTarget.value)} />
        <p>{is === 'here' ? bornWord : dueWord} <Calendar key={is} kind={`blank ${day ? '' : 'none'}`} value={day} onPick={is === 'here' ? setBorn : setDue} {...(is === 'here' ? { most: today } : { least: today })}>{day ? dayInWords(day) : whatDay}</Calendar></p>
      </div>
      <p class="aside" role="status">{asks && is === 'here' && !born ? words.noDayYet : ''}</p>
    </Sheet>
  )
}

export function Marks() {
  const both = children.value.filter((one) => alike(one, children.value))
  return (
    <Sheet title={words.tellApart}>
      {both.map(({ id, number, mark }, i) => (
        <Field key={id} name={words.markOf(nameOfChild(number))} value={mark} hint={words.markHints[i % 2]} most={longestMark} first={!i} onSave={(is) => void changeChild(id, { mark: is })} />
      ))}
      <p class="note">{words.markNote}</p>
    </Sheet>
  )
}
