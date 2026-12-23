// Who Clover is for, who looks after them, and how they're fed
import { useState } from 'preact/hooks'
import { membersOf, waysToFeed } from '../../core/index.ts'
import { child, clover, expecting, people } from '../../state.ts'
import { add, babysName, here, howFed, justMe, justUs, theirName, waiting, ways, whoElse, whoFor } from '../../words/join.ts'
import { Ask, startTyping, TypedName } from './ask.tsx'
import type { Step } from './me.tsx'
import { otherShape } from './rules.ts'
import { mine, saveChild } from './save.ts'

// The answer is also what the name is saved with, so a name is all that's typed.
export function Baby({ go }: { go: (step: 'born' | 'due') => void }) {
  const [typed, setName] = useState<string>()
  const name = typed ?? child.value?.name ?? ''
  const save = (step: 'born' | 'due') => {
    void saveChild({ name: name.trim(), ...(step === 'due' ? { born: null } : {}) })
    go(step)
  }
  return (
    <Ask title={whoFor} answers={<div class="pick"><button class="main" onClick={() => save('born')}>{here}</button><button class="main" onClick={() => save('due')}>{waiting}</button></div>}>
      <TypedName name={babysName} value={name} onType={setName} onDone={() => (document.activeElement as HTMLElement).blur()} />
    </Ask>
  )
}

export function Others({ done }: Step) {
  const [name, setName] = useState('')
  const others = people.value.filter((one) => one.id !== mine.value?.id && one.name)
  const save = () => {
    void clover.log({ kind: 'person', d: { json: JSON.stringify({ name: name.trim(), shape: otherShape(mine.value?.shape ?? 'round') }) } })
    done()
  }
  return (
    <Ask
      title={whoElse(child.value?.name ?? '')}
      answers={<div class="pick"><button class="main" onClick={() => (name.trim() ? save() : startTyping())}>{add(name.trim())}</button><button class="main" onClick={done}>{others.length ? justUs : justMe}</button></div>}
    >
      <TypedName name={theirName} value={name} onType={setName} onDone={save} />
      {others.length > 0 && <p class="aside">{others.map((one) => one.name).join(', ')}</p>}
    </Ask>
  )
}

export function Feeding({ done }: Step) {
  const chosen = membersOf(clover.single('family')).feeds
  return (
    <Ask
      title={howFed(child.value?.name ?? '', expecting.value)}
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
