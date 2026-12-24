// Photos among the things you keep: choosing one, and the one that belongs to a first
import { useEffect, useMemo } from 'preact/hooks'
import type { Entry } from '../../core/index.ts'
import { clover, entries } from '../../state.ts'
import { Icon } from '../../ui/icons.tsx'
import { addPhoto, Photo } from '../../ui/photos.tsx'
import { photoWords } from '../../words/photos.ts'
import { photo as say, together } from '../../words/us.ts'
import { others } from './who.ts'

export const photoOf = (id: string): Entry<'photo'> | undefined => entries.value.find((one): one is Entry<'photo'> => one.kind === 'photo' && one.d.on === id && !!one.d.file)

// The photo of a first, wherever that's shown. `small` is for one among many.
export function PhotoOn({ id, small = false }: { id: string; small?: boolean }) {
  const one = photoOf(id)
  return one ? <Photo name={one.d.file!} by={one.by} text={one.d.text} large={!small} /> : null
}

// Keeps it in place of the one that was there. `child` is who's on it, if that isn't simply whoever is in view.
export async function keepPhoto(file: File, d: { on?: string; text?: string }, child?: readonly number[]): Promise<{ id: string; wrong: string }> {
  const had = d.on && photoOf(d.on)
  const done = await addPhoto(file, d, child)
  if (!done.ok) return { id: '', wrong: photoWords.wrong[done.why] }
  if (had) void clover.remove(had.id)
  return { id: done.id, wrong: '' }
}

interface Props {
  file: File | undefined
  choose: (file: File) => void
  on?: string // The first that may have one already
}
export function Chosen({ file, choose, on = '' }: Props) {
  const url = useMemo(() => file && URL.createObjectURL(file), [file])
  useEffect(() => () => { if (url) URL.revokeObjectURL(url) }, [url])
  const has = !!file || !!photoOf(on)
  return (
    <>
      <label class={`choose ${has ? 'has' : ''}`}>
        <input type="file" accept="image/*" onChange={(e) => { const [one] = e.currentTarget.files ?? []; if (one) choose(one) }} />
        {url ? <img src={url} alt="" /> : <PhotoOn id={on} />}
        <span><Icon name="photo" size={24} />{has ? say.another : say.choose}</span>
      </label>
      {!has && <p class="aside">{photoWords.stays(together(others.value.map(({ name }) => name)))}</p>}
    </>
  )
}
