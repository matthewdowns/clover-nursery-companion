// A photo with a line of words under it
import { useState } from 'preact/hooks'
import { isTheirs } from '../../day/log.ts'
import { children, clover, family, local, me } from '../../state.ts'
import { open } from '../../ui/route.ts'
import { Photo } from '../../ui/photos.tsx'
import { Sheet } from '../../ui/sheet.tsx'
import { photo as say, together, writtenAt } from '../../words/us.ts'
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
  const [words, type] = useState<string>()
  const [wrong, setWrong] = useState('')
  const { once, busy } = useOnce()
  if (looking) return null
  const text = words ?? one?.d.text ?? ''
  const caption = (small?: string, onDone?: () => void) => <div class="caption"><Write name={say.words} hint={say.hint} value={text} most={most} small={small} onType={type} onDone={onDone} /></div>
  if (one) {
    const day = writtenAt(one.at, family.value.paused ? undefined : children.value[0], local.value)
    const mine = !isTheirs(one, me.value) && !gone
    const change = () => { if (text.trim() !== (one.d.text ?? '')) void clover.edit(id, { d: { text: text.trim() || null } }) }
    return (
      <Sheet title={say.name} kind="keepsake">
        {one.d.file && <Photo name={one.d.file} by={one.by} text={one.d.text} large />}
        {mine ? caption(day, change) : <p class="gist caption">{one.d.text}<small>{day}</small></p>}
        <Ending of={one} gone={gone} only={!mine && !gone} />
      </Sheet>
    )
  }
  if (known) return <Missing title={say.name} />
  const save = async (button: Element) => {
    const dialog = button.closest('dialog')!
    const done = await keepPhoto(file!, text.trim() ? { text: text.trim() } : {})
    setWrong(done.wrong)
    setId(done.id)
    if (done.id) atTop(dialog)
  }
  const to = together(others.value.map((each) => each.name))
  return (
    <Sheet title={say.name} kind="keepsake" foot={file && <Keep wrong={wrong} busy={busy} go={(button) => once(() => save(button))} />}>
      <Chosen file={file} choose={(next) => { setWrong(''); choose(next) }} />
      {file && caption()}
      {!file && to && <button class="wide" onClick={() => open('photo/send')}>{say.send(to)}</button>}
    </Sheet>
  )
}
