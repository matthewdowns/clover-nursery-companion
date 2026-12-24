// The sheet `born`, "Has Wren been born?": the words of a birth card, with blanks to fill in
import { useState } from 'preact/hooks'
import { readLength, readWeight, utcOf, type Child, type Read } from '../../core/index.ts'
import { child, childIn, children, clover, local, now, wall } from '../../state.ts'
import { shut, swap } from '../../ui/route.ts'
import { Sheet } from '../../ui/sheet.tsx'
import { noDayYet } from '../../words/children.ts'
import * as words from '../../words/join.ts'
import { hourSay } from '../../words/time.ts'
import { keep } from '../today/acts.ts'
import { Calendar, dayInWords, dayOf } from './day.tsx'
import { light, saveChild } from './save.ts'

const Blank = ({ name, value, onType, unit, letters }: { name: string; value: string; onType: (words: string) => void; unit: string; letters: number }) => (
  <label class="blank"><input value={value} aria-label={name} placeholder="0" inputMode="decimal" autoComplete="off" enterKeyHint="done" maxLength={6} style={{ '--letters': String(Math.max(value.length, letters)) }} onInput={(e) => onType(e.currentTarget.value)} /> {unit}</label>
)

// Of two who were expected together, one comes after the other.
export function TheyreHere({ id }: { id: string }) {
  const is = children.value.find((one) => String(one.number) === id) ?? children.value.find((one) => !one.born) ?? child.value
  return <BirthCard key={is?.id} is={is} />
}

function BirthCard({ is }: { is: Child | undefined }) {
  const withThem = children.value.filter((one) => is && one.id !== is.id && one.due === is.due)
  const units = clover.units.value
  const [name, setName] = useState(is?.name ?? '')
  const [day, setDay] = useState(is?.born ?? '') // Never filled in: somebody may only be looking, and *Save* is a birth.
  const [time, setTime] = useState('')
  const [pounds, setPounds] = useState('')
  const [ounces, setOunces] = useState('')
  const [length, setLength] = useState('')
  const [note, setNote] = useState('')

  const minutes = time ? Number(time.slice(0, 2)) * 60 + Number(time.slice(3)) : undefined
  const [y = 0, m = 0, d = 0] = day.split('-').map(Number)
  const at = (of: number) => utcOf(local.value.zone, y, m, d, of * 60)
  const [today, before] = [dayOf(now.value), dayOf(now.value - 86400)]

  const pick = (is: string) => {
    setDay(is)
    setNote('')
  }
  const save = () => {
    if (!day) return setNote(noDayYet)
    const [grams, long] = [readWeight(units, pounds, ounces), readLength(length, units)]
    const wrong = (read: Read) => 'why' in read && read.why !== 'empty'
    if (at(minutes ?? 0) > now.value) return setNote(words.toCome(day > today ? 'date' : 'time'))
    if (wrong(grams) || wrong(long)) return setNote(words.cantRead)
    const size = { ...('value' in grams ? { grams: grams.value } : {}), ...('value' in long ? { lengthMm: long.value } : {}) }
    const born = saveChild({ name: name.trim(), born: day, bornAt: minutes ?? null }, is?.id)
    const sizes = Object.keys(size).length ? clover.log({ kind: 'growth', ...childIn(is?.number), at: Math.min(now.value, at(minutes ?? 720)), d: size }) : undefined
    void keep('born', born, undefined, sizes)
    // Both flowers on the wall come up with the sun, unless it's quiet there.
    if (wall.value) light('amber', { flower: 'both', level: 25, seconds: 8, after: 0, atNight: false })
    const next = withThem.find((one) => !one.born)
    if (next) swap(`born/${next.number}`)
    else shut()
  }
  return (
    <Sheet title={is?.born ? words.birth : words.hasCome(is?.name ?? '')} kind="birth" foot={<button class="wide chief" onClick={save}>{words.keep}</button>}>
      <div class="announced">
        <input class="blank" value={name} aria-label={words.babysName} placeholder={words.babysName} maxLength={40} autoComplete="off" autoCorrect="off" autoCapitalize="words" enterKeyHint="done" spellcheck={false} style={{ '--letters': String((name || words.babysName).length) }} onInput={(e) => setName(e.currentTarget.value)} />
        <p>{words.born} <Calendar kind={`blank ${day ? '' : 'none'}`} value={day} onPick={pick} most={today}>{!day ? words.whatDay : day === today ? words.theirDay.today : day === before ? words.theirDay.yesterday : dayInWords(day)}</Calendar></p>
        <p>{words.at} <Calendar kind={`blank ${time ? '' : 'none'}`} type="time" value={time} onPick={setTime}>{minutes === undefined ? words.whatTime : hourSay(minutes, local.value)}</Calendar></p>
        <p>
          {units.weight === 'kg' ? <Blank name={words.weightIn.kg} value={pounds} onType={setPounds} unit="kg" letters={3} />
            : <><Blank name={words.weightIn.lb} value={pounds} onType={setPounds} unit="lb" letters={1} /> <Blank name={words.weightIn.oz} value={ounces} onType={setOunces} unit="oz" letters={2} /></>}
        </p>
        <p><Blank name={words.lengthIn[units.length]} value={length} onType={setLength} unit={units.length} letters={2} /></p>
      </div>
      <p class="aside" role="status">{note || words.dayIsEnough}</p>
    </Sheet>
  )
}
