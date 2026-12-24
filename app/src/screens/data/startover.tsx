// Starting over: what goes and what stays, a download, and then a button to hold. The days fade while it's held, and
// come back when it's let go.
import { useRef, useState } from 'preact/hooks'
import { ApiError } from '../../core/index.ts'
import { address, clover, local, setEmptied } from '../../state.ts'
import { Field, Main } from '../../ui/kit.tsx'
import { nameFirst } from '../../words/join.ts'
import { illSay } from '../../words/clover.ts'
import { dataWords, goesSay, inSafari, notErased, photosApart, photosToo, startWords, staysSay, without } from '../../words/data.ts'
import { sentences } from '../../words/entries.ts'
import { lamps, Unlit } from './box.tsx'
import { cantSave, Filling, leftOut, useEverything, usePhotos } from './download.tsx'
import { Hold } from './hold.tsx'
import { Days, useCopy } from './picture.tsx'
import { Telling } from './telling.tsx'

const List = ({ name, all }: { name: string; all: string[] }) => <section><h3>{name}</h3><ul>{all.map((one) => <li key={one}>{one}</li>)}</ul></section>

export function StartOver() {
  const copy = useCopy()
  const file = useEverything()
  const photos = usePhotos()
  const [step, setStep] = useState<'what' | 'hold' | 'name' | 'over'>('what')
  const [held, setHeld] = useState(false)
  const [plain, setPlain] = useState(false)
  const [waits, setWaits] = useState(false)
  const [why, setWhy] = useState<Parameters<typeof notErased>[0]>()
  const [name, setName] = useState('')
  const asked = useRef<Promise<unknown>>(Promise.resolve())
  const { link, records } = clover.state.value

  const erase = async () => {
    setHeld(false)
    setWaits(true)
    try {
      await asked.current
      setEmptied(true) // Already now, for a page that's closed before there's an answer
      const it = await clover.startOver(name ? { name } : {})
      if (it.ok || it.why === 'name') setStep(it.ok ? 'over' : 'name')
      else setWhy(it.why)
      if (!it.ok && it.why !== 'unsure') setEmptied(false)
    } catch (error) {
      setEmptied(false)
      const code = error instanceof ApiError && error.code
      if (code === 'erasing') setStep('over') // Another parent was faster.
      else setWhy(code === 'damaged' ? code : 'no')
    }
    setWaits(false)
  }

  // Another parent may do it while this is open. The page behind this says when it's done, and this closes then.
  if (step === 'over' || (records === 'erasing' && !waits && why !== 'unsure')) {
    return <Telling say={startWords.erasing} more={startWords.erasingMore}><Unlit /></Telling>
  }
  if (link === 'away') return <Telling say={illSay('away', { health: undefined, heardAt: null, now: 0, local: local.value }).say} more={startWords.away} />
  if (step === 'name') {
    return (
      <Telling say={startWords.nameSay} foot={<Main lacks={!name.trim() && nameFirst} onClick={() => setStep('hold')}>{startWords.goOn}</Main>}>
        <Field name={startWords.name} value={name} onType={setName} most={40} first />
      </Telling>
    )
  }
  if (step === 'hold') {
    return (
      <Telling
        {...(waits ? { say: startWords.wait } : why ? notErased(why) : { say: startWords.hold, more: plain ? startWords.tapMore : startWords.holdMore })}
        foot={!waits && (
          <Hold
            name={startWords.erase} plain={plain} onPlain={setPlain} onDone={() => void erase()}
            onHeld={(on) => { setHeld(on); if (on) setWhy(undefined) }}
            onStart={() => { asked.current = clover.askToStartOver(); asked.current.catch(() => {}) }}
          />
        )}
      >
        <div class={`fading ${held || waits ? 'faded' : ''}`}><Days here={copy?.entries ?? []} /></div>
      </Telling>
    )
  }
  const left = leftOut(copy?.backup)
  const next = cantSave ? undefined : !file.made ? <Filling part={file.part} name={startWords.download} onClick={() => void file.start()} />
    : photos.n > 0 && !photos.made ? <Filling part={photos.part} name={photosToo(photos.n)} onClick={() => void photos.start()} />
    : undefined
  return (
    <Telling
      say={startWords.say} more={sentences(startWords.more, photos.say || file.say || (left > 0 && without(left, local.value)), photos.n > 0 && !photos.made && photosApart(photos.n), cantSave && inSafari(address), cantSave && photos.n > 0 && dataWords.holdPhoto)}
      foot={<>{next}<button class={next ? 'quiet' : 'wide chief'} onClick={() => setStep('hold')}>{!file.made && !cantSave ? startWords.without : next ? startWords.noPhotos(photos.n) : startWords.goOn}</button></>}
    >
      <div class="scales">
        <List name={startWords.goes} all={goesSay((copy?.entries.length ?? 0) - left, photos.n, left, local.value)} />
        <List name={startWords.stays} all={staysSay(lamps().length > 0)} />
      </div>
    </Telling>
  )
}
