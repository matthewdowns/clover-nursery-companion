// This phone knows other records than the Clover it has found. A parent started that one over, or it's another box:
// the family's new one, or the one of a friend they're visiting. Nothing on this phone goes until somebody says so.
import { useEffect, useState } from 'preact/hooks'
import { clover, local } from '../../state.ts'
import { open, swap } from '../../ui/route.ts'
import { dataWords, otherWords, photosToo, stillHas, stillWaiting } from '../../words/data.ts'
import { Join } from '../join/index.tsx'
import { Box } from './box.tsx'
import { Filling, useEverything, usePhotos } from './download.tsx'
import { Emptied } from './emptied.tsx'
import { Hold } from './hold.tsx'
import { Days, useCopy } from './picture.tsx'
import { Said } from './telling.tsx'

export const OtherClover = () => (clover.state.value.records === 'other' ? <Another /> : <Emptied />)

function Another() {
  const copy = useCopy()
  const file = useEverything()
  const photos = usePhotos()
  const [wanted, setWanted] = useState(false) // Its entries, on this Clover. For that, the phone has to be in first.
  const [leaving, setLeaving] = useState(false)
  const { other, access } = clover.state.value
  const joined = access === 'joined'
  const joins = wanted && !joined
  // Joining is a step in the phone's history, so Back leads here again. What Join adds to the history keeps the mark.
  useEffect(() => {
    if (!joins) return
    history.pushState({ ...history.state, joins }, '')
    const move = () => { if (!history.state?.joins) setWanted(false) }
    window.addEventListener('popstate', move)
    return () => window.removeEventListener('popstate', move)
  }, [joins])
  useEffect(() => {
    if (!wanted || !joined) return
    setWanted(false)
    const next = history.state?.joins ? swap : open
    next('restore/back')
  }, [wanted, joined])
  if (joins) return <Join />

  const different = other !== 'erased'
  const all = copy?.entries ?? []
  const unsent = copy?.backup.unsent
  // A helper's phone, or one that was taken off, has nothing of its own to keep.
  if (copy === null || (copy && !all.length)) {
    return (
      <main class="place telling other-clover">
        <h1><Said say={different ? otherWords.different : otherWords.erased} /></h1>
        <p class="tells">{different ? otherWords.visiting : otherWords.helper}</p>
        <div class="clover-wall"><Box glow="off" named={false} /></div>
        <div class="ways-on"><button class="wide chief" onClick={() => void clover.forget()}>{otherWords.join}</button></div>
      </main>
    )
  }
  const more = different ? `${stillHas(all.length, local.value)} ${otherWords.differentMore}` : `${otherWords.erasedMore} ${stillHas(all.length, local.value)}`
  const aside = file.say || photos.say || (unsent ? stillWaiting(unsent, local.value) : '')
  return (
    <main class="place telling other-clover">
      <h1><Said say={leaving ? otherWords.freshSay : different ? otherWords.different : otherWords.erased} /></h1>
      {copy && <p class="tells">{leaving ? otherWords.freshMore : more}</p>}
      {copy && <Days here={all} />}
      {aside && <p class="tells" role="status">{aside}</p>}
      <div class="ways-on">
        {leaving ? (
          <>
            <Hold name={otherWords.freshHold} onDone={() => void clover.forget()} />
            <button class="wide" onClick={() => setLeaving(false)}>{otherWords.keep}</button>
          </>
        ) : (
          <>
            {different && <button class="wide chief" onClick={() => setWanted(true)}>{otherWords.back}</button>}
            {file.made && photos.n > 0 && !photos.made
              ? <Filling chief={!different} part={photos.part} name={photosToo(photos.n)} onClick={() => void photos.start()} />
              : <Filling chief={!different && !file.made} part={file.part} name={file.made ? dataWords.again : otherWords.download} onClick={() => void file.start()} />}
            <button class={!different && file.made && (photos.made || !photos.n) ? 'wide chief' : 'quiet'} onClick={() => setLeaving(true)}>{otherWords.fresh}</button>
          </>
        )}
      </div>
    </main>
  )
}
