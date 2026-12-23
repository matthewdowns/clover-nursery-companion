// What a phone sees that isn't on the Clover it knew. A parent has started that one over, or it's another box: the
// family's new one, or the one of a friend they're visiting. Nothing on this phone goes until somebody says so.
import { useEffect, useState } from 'preact/hooks'
import { clover, local, setEmptied } from '../../state.ts'
import { swap } from '../../ui/route.ts'
import { dataWords, otherWords, photosToo, restoreWords, stillHas, stillWaiting } from '../../words/data.ts'
import { Join } from '../join/index.tsx'
import { Unlit } from './box.tsx'
import { Filling, useEverything, usePhotos } from './download.tsx'
import { Emptied } from './emptied.tsx'
import { Hold } from './hold.tsx'
import { Days, useCopy } from './picture.tsx'
import { useRestore } from './restore.tsx'
import { OnPage } from './telling.tsx'

export function OtherClover() {
  const [puts, begin] = useStep()
  useEffect(() => () => setEmptied(false), []) // Once this phone sees something else, it's over.
  const { records, access } = clover.state.value
  const other = records === 'other'
  if (puts) return other && access !== 'joined' ? <Join /> : <PutBack from={other ? 'back' : ''} />
  return other ? <Another onPut={begin} /> : <Emptied onPut={begin} />
}

// Putting entries back is a step in the phone's history, so its Back leads here again. What Join adds to the history
// keeps the mark.
function useStep(): [inside: boolean, begin: () => void] {
  const isIn = () => !!history.state?.puts
  const [inside, setInside] = useState(isIn)
  useEffect(() => {
    const move = () => setInside(isIn())
    window.addEventListener('popstate', move)
    return () => window.removeEventListener('popstate', move)
  }, [])
  return [inside, () => {
    history.pushState({ ...history.state, puts: true }, '')
    setInside(true)
  }]
}

// Once it has begun, this phone is on Clover again, so it sees Today, and the rest of it on a sheet.
function PutBack({ from }: { from: string }) {
  const told = useRestore(from, () => swap('restore'))
  const free = !clover.restorer.state.value
  return <OnPage {...told} foot={<>{told.foot}{free && <button class="wide" onClick={() => history.back()}>{restoreWords.notNow}</button>}</>} />
}

function Another({ onPut }: { onPut: () => void }) {
  const copy = useCopy()
  const file = useEverything()
  const photos = usePhotos()
  const [leaving, setLeaving] = useState(false)
  const [plain, setPlain] = useState(false)
  const different = clover.state.value.other !== 'erased'
  const say = different ? otherWords.different : otherWords.erased
  const all = copy?.entries ?? []
  const unsent = copy?.backup.unsent
  // A helper's phone, or one that was taken off, has nothing of its own to keep.
  if (copy === null || (copy && !all.length)) {
    return (
      <OnPage say={say} more={different ? otherWords.visiting : otherWords.helper} foot={<button class="wide chief" onClick={() => void clover.forget()}>{otherWords.join}</button>}>
        <Unlit />
      </OnPage>
    )
  }
  if (leaving) {
    return (
      <OnPage
        say={otherWords.freshSay} more={otherWords.freshMore}
        foot={<><Hold name={otherWords.freshHold} plain={plain} onPlain={setPlain} onDone={() => void clover.forget()} /><button class="wide" onClick={() => setLeaving(false)}>{otherWords.keep}</button></>}
      >
        <Days here={all} />
      </OnPage>
    )
  }
  const has = stillHas(all.length, local.value)
  const aside = file.say || photos.say || (unsent ? stillWaiting(unsent, local.value) : '')
  const kept = file.made && (photos.made || !photos.n)
  return (
    <OnPage
      say={say} more={copy && (different ? `${has} ${otherWords.differentMore}` : `${otherWords.erasedMore} ${has}`)}
      foot={
        <>
          {different && <button class="wide chief" onClick={onPut}>{otherWords.back}</button>}
          {file.made && photos.n > 0 && !photos.made
            ? <Filling chief={!different} part={photos.part} name={photosToo(photos.n)} onClick={() => void photos.start()} />
            : <Filling chief={!different && !file.made} part={file.part} name={file.made ? dataWords.again : otherWords.download} onClick={() => void file.start()} />}
          <button class={!different && kept ? 'wide chief' : 'quiet'} onClick={() => setLeaving(true)}>{otherWords.fresh}</button>
        </>
      }
    >
      {copy && <Days here={all} />}
      {aside && <p class="tells" role="status">{aside}</p>}
    </OnPage>
  )
}
