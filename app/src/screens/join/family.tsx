// Who Clover is for, who looks after them, and how they're fed
import { useState } from 'preact/hooks'
import { several } from '../../children.ts'
import { longestMark, membersOf, waysToFeed } from '../../core/index.ts'
import { child, children, clover, expecting, now, people } from '../../state.ts'
import { markHints, markNote, markOf, tellApart } from '../../words/children.ts'
import {
  add, babysName, babyWhy, elseWhy, feedsWhy, firstBorn, goOn, here, howFed, justMe, justOne, justUs, theirName, theOne, twins, twinsNames, waiting, ways, weJustKnow, whoElse, whoFor, theirsFirst, wasAdded,
} from '../../words/join.ts'
import { Ask, startTyping, TypedName } from './ask.tsx'
import type { Step } from './me.tsx'
import { otherShape } from './rules.ts'
import { mine, saveChild } from './save.ts'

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
  const leave = () => (document.activeElement as HTMLElement).blur()
  return (
    <Ask
      title={whoFor(two)} why={babyWhy(two)}
      answers={(
        <>
          <button class="other" onClick={() => setTwo(!two)}>{two ? justOne : twins}</button>
          <div class="pick"><button class="main" onClick={() => save('born')}>{here}</button><button class="main" onClick={() => save('due')}>{waiting}</button></div>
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
  const others = people.value.filter((one) => one.id !== mine.value?.id && one.name).map((one) => one.name)
  const save = () => {
    void clover.log({ kind: 'person', d: { json: JSON.stringify({ name: name.trim(), shape: otherShape(mine.value?.shape ?? 'round') }) } })
    setName('')
  }
  return (
    <Ask
      title={whoElse(child.value?.name ?? '', several.value)} why={others.length ? undefined : elseWhy}
      answers={<div class="pick"><button class="main" onClick={() => (name.trim() ? save() : startTyping(theirsFirst))}>{add(name.trim())}</button><button class="main" onClick={done}>{others.length ? justUs : justMe}</button></div>}
    >
      <TypedName name={theirName} value={name} onType={setName} onDone={save} />
      {others.length > 0 && <p class="aside" role="status">{wasAdded(others)}</p>}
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
