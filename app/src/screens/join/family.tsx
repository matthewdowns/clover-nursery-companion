// Who Clover is for, who looks after them, and how they're fed
import { useState } from 'preact/hooks'
import { several } from '../../children.ts'
import { longestMark, membersOf, waysToFeed } from '../../core/index.ts'
import { child, children, clover, expecting, now, people } from '../../state.ts'
import { markHints, markNote, markOf, tellApart } from '../../words/children.ts'
import {
  add, babysName, babyWhy, cancel, changeName, elseWhy, feedsWhy, firstBorn, goOn, here, howFed, justMe, justOne, justUs, saveName, theirName, theOne, twins, twinsNames, waiting, ways, weJustKnow, whoElse, whoFor, theirsFirst, wasAdded,
} from '../../words/join.ts'
import { Ask, startTyping, TypedName } from './ask.tsx'
import type { Step } from './me.tsx'
import { otherShape } from './rules.ts'
import { known, mine, saveChild, savePerson } from './save.ts'

// The answer is also what the names are saved with, so a name is all that's typed. While a family sets up, the first two
// children are these two: whoever was born first is the first one, also for Clover.
export function Baby({ go }: { go: (step: 'born' | 'due') => void }) {
  const [one, other] = children.value
  const [typed, setName] = useState<string>()
  const [second, setSecond] = useState<string>()
  const [two, setTwo] = useState(!!other)
  const [name, also] = [typed ?? one?.name ?? '', second ?? other?.name ?? '']
  const save = (step: 'born' | 'due') => {
    const waits = step === 'due' ? { born: null } : {}
    void saveChild({ name: name.trim(), ...waits }, one?.id, now.value - 1)
    if (two) void saveChild({ name: also.trim(), ...waits }, other?.id)
    else if (other) void clover.remove(other.id)
    go(step)
  }
  // What was answered, once somebody comes back to it
  const born = known(one?.id).born
  const leave = () => (document.activeElement as HTMLElement).blur()
  return (
    <Ask
      title={whoFor(two)} why={babyWhy(two)}
      answers={(
        <>
          <button class="other" onClick={() => setTwo(!two)}>{two ? justOne : twins}</button>
          <div class="pick"><button class="main" aria-pressed={!!born} onClick={() => save('born')}>{here}</button><button class="main" aria-pressed={born === null} onClick={() => save('due')}>{waiting}</button></div>
        </>
      )}
    >
      <TypedName name={two ? twinsNames[0] : babysName} value={name} onType={setName} onDone={leave} also={two ? { name: twinsNames[1], value: also, onType: setSecond } : undefined} note={two ? firstBorn : undefined} />
    </Ask>
  )
}

// Only for two who are here. It can be left out, and Settings has it as well.
export function Marks({ done }: Step) {
  const [marks, setMarks] = useState(() => children.value.map((one) => one.mark))
  const save = () => {
    children.value.forEach(({ id, mark }, i) => { if (mark !== marks[i]!.trim()) void saveChild({ mark: marks[i]!.trim() }, id) })
    done()
  }
  return (
    <Ask title={tellApart} why={markNote} answers={<button class="main" onClick={save}>{marks.some((one) => one.trim()) ? goOn : weJustKnow}</button>}>
      <div class="body">
        {children.value.map(({ id, name }, i) => (
          <label class="phone" key={id}>
            <span>{markOf(name || theOne(i))}</span>
            <input value={marks[i]} placeholder={markHints[i]} maxLength={longestMark} enterKeyHint="done" autoComplete="off" onInput={(e) => setMarks(marks.map((mark, n) => (n === i ? e.currentTarget.value : mark)))} />
          </label>
        ))}
      </div>
    </Ask>
  )
}

export function Others({ done }: Step) {
  const [name, setName] = useState('')
  const [changes, setChanges] = useState<string>() // Whose name it is, if it's one that was added already
  const others = people.value.filter((one) => one.id !== mine.value?.id && one.name)
  const save = () => {
    void (changes ? savePerson({ name: name.trim() }, changes) : savePerson({ name: name.trim(), shape: otherShape(mine.value?.shape ?? 'round') }))
    turnTo()
  }
  const turnTo = (one?: (typeof others)[number]) => {
    setChanges(one?.id)
    setName(one?.name ?? '')
    if (one) document.querySelector<HTMLElement>('.naming input')!.focus()
  }
  return (
    <Ask
      title={whoElse(child.value?.name ?? '', several.value)} why={others.length ? undefined : elseWhy}
      answers={<div class="pick"><button class="main" onClick={() => (name.trim() ? save() : startTyping(theirsFirst))}>{changes ? saveName : add(name.trim())}</button><button class="main" onClick={changes ? () => turnTo() : done}>{changes ? cancel : others.length ? justUs : justMe}</button></div>}
    >
      <TypedName name={theirName} value={name} onType={setName} onDone={save} />
      {others.length > 0 && !changes && (
        <div class="aside">
          <p role="status">{wasAdded(others.map((one) => one.name))}</p>
          {others.map((one) => <button key={one.id} onClick={() => turnTo(one)}>{changeName(one.name)}</button>)}
        </div>
      )}
    </Ask>
  )
}

export function Feeding({ done }: Step) {
  const chosen = membersOf(clover.single('family')).feeds
  return (
    <Ask
      title={howFed(child.value?.name ?? '', expecting.value, several.value)} why={feedsWhy}
      answers={
        <div class="pick many">
          {waysToFeed.map((one) => (
            <button key={one} class="main" aria-pressed={chosen === one} onClick={() => { void clover.share('family', { feeds: one }); done() }}>{ways[one]}</button>
          ))}
        </div>
      }
    />
  )
}
