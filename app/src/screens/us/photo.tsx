// A photo with a line of words under it
import { useRef, useState } from 'preact/hooks'
import { childOf, numberInView, several, whose } from '../../children.ts'
import type { Entry } from '../../core/index.ts'
import { isTheirs } from '../../day/log.ts'
import { family, local, me } from '../../state.ts'
import { ItsChild } from '../../ui/its.tsx'
import { Main } from '../../ui/kit.tsx'
import { open } from '../../ui/route.ts'
import { Photo } from '../../ui/photos.tsx'
import { Sheet } from '../../ui/sheet.tsx'
import { Whose } from '../../ui/whose.tsx'
import { photo as say, together, us, writtenAt } from '../../words/us.ts'
import { rewrite } from '../care/acts.ts'
import { useOnce } from './acts.ts'
import { HandOver } from './handover.tsx'
import { atTop, Ending, Keep, Missing, useEntry } from './kept.tsx'
import { Chosen, keepPhoto } from './pictures.tsx'
import { Write } from './said.tsx'
import { others } from './who.ts'

const most = 80

export const PhotoSheet = ({ id }: { id: string }) => (id === 'send' ? <HandOver /> : <Page id={id} />)

function Page({ id: known }: { id: string }) {
  const [id, setId] = useState(known)
  const { one, gone, looking } = useEntry(id, 'photo')
  const [file, choose] = useState<File>()
  const [words, write] = useState<string>()
  const was = useRef<Entry>(undefined) // The photo as it was when somebody began to type
  const [on, put] = useState([numberInView.value]) // Whoever is on it. Often that's both.
  const [wrong, setWrong] = useState('')
  const { once, busy } = useOnce()
  const [edits, setEdits] = useState(false)
  if (looking) return null
  const type = (is: string) => {
    was.current ??= one
    write(is)
  }
  const text = words ?? one?.d.text ?? ''
  const caption = (small?: string) => <div class="caption"><Write name={say.words} hint={say.hint} value={text} most={most} small={small} onType={type} /></div>
  if (one) {
    const day = writtenAt(one.at, family.value.paused ? undefined : childOf(one), local.value, false, whose(one))
    const mine = !isTheirs(one, me.value) && !gone
    const change = () => { if (text.trim() !== (one.d.text ?? '')) void rewrite(was.current ?? one, { d: { text: text.trim() || null } }) }
    return (
      <Sheet title={say.name} kind="keepsake" foot={edits && !gone && <Main onClick={() => { change(); setEdits(false) }}>{say.save}</Main>}>
        {one.d.file && <Photo name={one.d.file} by={one.by} text={one.d.text} large />}
        {edits && !gone ? caption(day) : <p class="gist caption">{one.d.text}<small>{day}</small></p>}
        {!gone && <ItsChild entry={one} />}
        <Ending of={one} gone={gone} only={!mine && !gone} {...(!edits && { change: () => { write(undefined); was.current = one; setEdits(true) } })} />
      </Sheet>
    )
  }
  if (known) return <Missing title={say.name} />
  const save = async (button: Element) => {
    const dialog = button.closest('dialog')!
    const done = await keepPhoto(file!, text.trim() ? { text: text.trim() } : {}, several.value ? on : undefined)
    setWrong(done.wrong)
    setId(done.id)
    if (done.id) atTop(dialog)
  }
  const to = together(others.value.map((each) => each.name))
  return (
    <Sheet title={us.photo[0]} kind="keepsake" foot={file && <Keep name={say.save} wrong={wrong} busy={busy} go={(button) => once(() => save(button))} />}>
      <Chosen file={file} choose={(next) => { setWrong(''); choose(next) }} />
      {file && caption()}
      {file && <Whose value={on} onChange={put} both />}
      {!file && to && <button class="wide" onClick={() => open('photo/send')}>{say.send(to)}</button>}
    </Sheet>
  )
}
