// Starting over: what goes and what stays, a download, and then a button to hold. The days fade while it's held, and
// come back when it's let go.
import { useRef, useState } from 'preact/hooks'
import { ApiError } from '../../core/index.ts'
import { clover, local } from '../../state.ts'
import { Field } from '../../ui/kit.tsx'
import { illSay } from '../../words/clover.ts'
import { goesSay, notErased, photosToo, startWords, staysSay } from '../../words/data.ts'
import { Box } from './box.tsx'
import { Filling, useEverything, usePhotos } from './download.tsx'
import { Hold } from './hold.tsx'
import { Days, useCopy } from './picture.tsx'
import { Telling } from './telling.tsx'

const whyOf = (error: unknown) => (error instanceof ApiError && error.code === 'damaged' ? 'damaged' : 'no')

const List = ({ name, all }: { name: string; all: string[] }) => <section><h3>{name}</h3><ul>{all.map((one) => <li key={one}>{one}</li>)}</ul></section>

export function StartOver() {
  const copy = useCopy()
  const file = useEverything()
  const photos = usePhotos()
  const [step, setStep] = useState<'what' | 'hold' | 'name' | 'over'>('what')
  const [held, setHeld] = useState(false)
  const [said, setSaid] = useState<{ say: string; more: string }>()
  const [name, setName] = useState('')
  const asked = useRef<Promise<unknown>>(Promise.resolve())
  const { link, records } = clover.state.value

  const erase = async () => {
    setHeld(false)
    setSaid({ say: startWords.wait, more: '' })
    try {
      await asked.current
      const it = await clover.startOver(name ? { name } : {})
      setSaid(it.ok || it.why === 'name' ? undefined : notErased(it.why))
      if (it.ok || it.why === 'name') setStep(it.ok ? 'over' : 'name')
    } catch (error) {
      setSaid(notErased(whyOf(error)))
    }
  }

  if (step === 'over' || records === 'erasing') { // Another parent may have been faster.
    const going = records === 'erasing'
    return (
      <Telling
        say={going ? startWords.erasing : startWords.done}
        more={going ? startWords.erasingMore : file.made ? startWords.haveFile : startWords.doneMore}
      >
        <div class="clover-wall"><Box glow="off" named={false} /></div>
        {!going && <p class="commands">{startWords.handOn}<code class="copied">{startWords.command}</code></p>}
      </Telling>
    )
  }
  if (link === 'away') return <Telling say={illSay('away', { health: undefined, heardAt: null, now: 0, local: local.value }).say} more={startWords.away} />
  if (step === 'name') {
    return (
      <Telling say={startWords.nameSay} more={startWords.nameMore} foot={<button class="wide chief" disabled={!name.trim()} onClick={() => setStep('hold')}>{startWords.goOn}</button>}>
        <Field name={startWords.name} value={name} onSave={setName} onType={setName} most={40} first />
      </Telling>
    )
  }
  if (step === 'hold') {
    const waits = said?.say === startWords.wait
    return (
      <Telling
        {...(said ?? { say: startWords.hold, more: startWords.holdMore })}
        foot={!waits && (
          <Hold
            name={startWords.erase} onDone={() => void erase()}
            onHeld={(on) => { setHeld(on); if (on) setSaid(undefined) }}
            onStart={() => { asked.current = clover.askToStartOver(); asked.current.catch(() => {}) }}
          />
        )}
      >
        <div class={`fading ${held || waits ? 'faded' : ''}`}><Days here={copy?.entries ?? []} /></div>
      </Telling>
    )
  }
  const next = !file.made ? <Filling part={file.part} name={startWords.download} onClick={() => void file.start()} />
    : photos.n > 0 && !photos.made ? <Filling part={photos.part} name={photosToo(photos.n)} onClick={() => void photos.start()} />
    : undefined
  return (
    <Telling
      say={startWords.say} more={photos.say || file.say || startWords.more}
      foot={<>{next}<button class={next ? 'quiet' : 'wide chief'} onClick={() => setStep('hold')}>{file.made ? startWords.goOn : startWords.without}</button></>}
    >
      <div class="scales">
        <List name={startWords.goes} all={goesSay(copy?.entries.length ?? 0, photos.n, local.value)} />
        <List name={startWords.stays} all={staysSay(!!file.made)} />
      </div>
    </Telling>
  )
}
