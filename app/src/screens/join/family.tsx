// Who Clover is for: a name if there's one already, and the day they were born or are due
import { useState } from 'preact/hooks'
import { children, clover, local, now } from '../../state.ts'
import { Choice } from '../../ui/kit.tsx'
import * as words from '../../words/join.ts'
import { age } from '../../words/time.ts'
import { Ask, startTyping, TypedName } from './ask.tsx'
import { Calendar, dayInWords, dayOf } from './day.tsx'
import type { Step } from './me.tsx'
import { known, saveChild } from './save.ts'

const Day = ({ name, value, empty = words.chooseDate, onPick, least, most }: { name: string; value: string; empty?: string; onPick: (day: string) => void; least?: string; most?: string }) => (
  <div class="dayof"><span aria-hidden="true">{name}</span><Calendar kind={value ? 'answered' : 'answered none'} label={name} value={value} onPick={onPick} {...(least ? { least } : {})} {...(most ? { most } : {})}>{value ? dayInWords(value) : empty}</Calendar></div>
)

// While a family sets up, the first two children are these two: whoever was born first is the first one, also for Clover.
export function Baby({ done }: Step) {
  const [one, other] = children.value
  const had = known(one?.id)
  const [typed, setName] = useState<string>()
  const [second, setSecond] = useState<string>()
  const [two, setTwo] = useState(!!other)
  const [is, setIs] = useState<'here' | 'waiting' | undefined>(had.born ? 'here' : had.born === null ? 'waiting' : undefined)
  const [day, setDay] = useState(one?.born ?? '')
  const [later, setLater] = useState(other?.born && other.born !== one?.born ? other.born : '')
  const [due, setDue] = useState(one?.due ?? '')
  const [name, also] = [typed ?? one?.name ?? '', second ?? other?.name ?? '']
  const today = dayOf(now.value)
  const apart = later > day // One day for both. The second one can have another, and never an earlier one.
  const save = () => {
    if (!is) return startTyping(words.bornFirst, '.born')
    if (is === 'here' && !day) return startTyping(words.dayFirst, '.answered')
    const days = is === 'here' ? { born: day } : { born: null, due: due || null }
    void saveChild({ name: name.trim(), ...days }, one?.id, now.value - 1)
    if (two) void saveChild({ name: also.trim(), ...days, ...(is === 'here' && apart ? { born: later } : {}) }, other?.id)
    else if (other) void clover.remove(other.id)
    done()
  }
  const old = day && age(day, now.value, local.value)
  return (
    <Ask
      title={words.whoFor(two)}
      answers={<><button class="main" onClick={save}>{words.goOn}</button><button class="other" onClick={() => setTwo(!two)}>{two ? words.justOne : words.twins}</button></>}
    >
      <TypedName
        name={two ? words.twinsNames[0] : words.babysName} value={name} onType={setName} onDone={() => (document.activeElement as HTMLElement).blur()} named
        also={two ? { name: words.twinsNames[1], value: also, onType: setSecond } : undefined} note={two ? words.twinsLater : words.nameLater}
      />
      <div class="born"><Choice title={<span class="unseen">{words.isBorn}</span>} options={[{ value: 'here', name: words.here }, { value: 'waiting', name: words.waiting }]} value={is} onChange={setIs} /></div>
      {is === 'here' && (
        <>
          <Day name={words.birthDate} value={day} onPick={setDay} most={today} />
          {old && <p class="hint" role="status">{two && !apart ? words.bothOld(old) : words.old(old)}</p>}
          {two && day && day < today && <Day name={words.birthDateOf(also.trim())} value={apart ? later : ''} empty={words.sameDay} onPick={setLater} least={day} most={today} />}
        </>
      )}
      {is === 'waiting' && <><Day name={words.dueDate} value={due} onPick={setDue} least={dayOf(now.value - 21 * 86400)} /><p class="hint">{words.dueLater}</p></>}
    </Ask>
  )
}
