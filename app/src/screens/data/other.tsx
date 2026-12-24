// What a phone sees that isn't on the Clover it knew. A parent has started that one over, or it's another box: the
// family's new one, or the one of a friend they're visiting. Nothing on this phone goes until somebody says so.
import { useEffect, useLayoutEffect, useState } from 'preact/hooks'
import { clover, local, setEmptied } from '../../state.ts'
import { back, swap } from '../../ui/route.ts'
import { again, otherWords, photosToo, restoreWords, stillHas, stillWaiting } from '../../words/data.ts'
import { Join } from '../join/index.tsx'
import { Unlit } from './box.tsx'
import { cantSave, Filling, useEverything, usePhotos } from './download.tsx'
import { Emptied } from './emptied.tsx'
import { Hold } from './hold.tsx'
import { Days, useCopy } from './picture.tsx'
import { useRestore } from './restore.tsx'
import { OnPage } from './telling.tsx'

export function OtherClover() {
  const [puts, begin, leave] = useStep()
  useEffect(() => () => setEmptied(false), []) // Once this phone sees something else, it's over.
  const { records, access } = clover.state.value
  const other = records === 'other'
  const job = clover.restorer.state.value
  // One that has begun here shows itself, after a reload too. Any other was for the Clover before.
  const goes = !!job && job.state !== 'over' && job.why !== 'otherClover' && (!other || job.back)
  const put = async () => {
    if (job) await clover.restorer.dismiss()
    begin()
  }
  if (!puts && !goes) return other ? <Another onPut={() => void put()} /> : <Emptied onPut={() => void put()} />
  return other && access !== 'joined' && !goes ? <Join onLeave={leave} /> : <PutBack from={other ? 'back' : ''} onLeave={leave} />
}

// Putting entries back is a step in the phone's history, so its Back leads here again. What Join adds to the history keeps
// the mark, and is passed over once this phone is in.
function useStep(): [inside: boolean, begin: () => void, leave: () => void] {
  const isIn = () => !!history.state?.puts
  const [inside, setInside] = useState(isIn)
  useEffect(() => {
    const move = () => {
      const { access, records } = clover.state.value
      if (isIn() && records === 'other' && access === 'joined') history.back()
      else setInside(isIn())
    }
    window.addEventListener('popstate', move)
    return () => window.removeEventListener('popstate', move)
  }, [])
  const begin = () => {
    history.pushState({ ...history.state, puts: true }, '')
    setInside(true)
  }
  const leave = () => {
    if (!inside) return
    setInside(false)
    back()
  }
  return [inside, begin, leave]
}

// Soon after it has begun, this phone is on Clover again. Then it sees Today, and the rest of this on a sheet.
function PutBack({ from, onLeave }: { from: string; onLeave: () => void }) {
  const told = useRestore(from, onLeave)
  const begun = !!clover.restorer.state.value
  useLayoutEffect(() => { if (begun) swap('restore') }, [begun])
  return <OnPage {...told} foot={<>{told.foot}{!begun && <button class="wide" onClick={onLeave}>{restoreWords.notNow}</button>}</>} />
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
  const aside = file.say || photos.say || (unsent && !cantSave ? stillWaiting(unsent, local.value) : '')
  return (
    <OnPage
      say={say} more={copy && `${different ? '' : `${otherWords.erasedMore} `}${has} ${different ? otherWords.differentMore : otherWords.againMore}`}
      foot={
        <>
          <button class="wide chief" onClick={onPut}>{different ? otherWords.back : otherWords.again}</button>
          {cantSave ? null : file.made && photos.n > 0 && !photos.made
            ? <Filling chief={false} part={photos.part} name={photosToo(photos.n)} onClick={() => void photos.start()} />
            : <Filling chief={false} part={file.part} name={file.made ? again(otherWords.download) : otherWords.download} onClick={() => void file.start()} />}
          <button class="quiet" onClick={() => setLeaving(true)}>{otherWords.fresh}</button>
        </>
      }
    >
      {copy && <Days here={all} />}
      {aside && <p class="tells" role="status">{aside}</p>}
    </OnPage>
  )
}
