// A poster to save or to print by itself: a month, the first year, or a single day
import { render, type ComponentChildren } from 'preact'
import { useEffect, useRef, useState } from 'preact/hooks'
import { child, family, look } from '../../state.ts'
import { saveFile } from '../../ui/save.ts'
import { Sheet } from '../../ui/sheet.tsx'
import { Main } from '../../ui/kit.tsx'
import { book, drawingOf, fileName, noPicture, ofWhom, posterOf } from '../../words/book.ts'
import { firstYear, whose } from './months.ts'
import { paperFor } from './paper.ts'
import { InDays, slowly } from './plate.tsx'
import { useShown, type Shown } from './shown.ts'
import { posterFonts, typeset, type Poster } from './typeset.ts'

// Undefined if it was stopped, because nobody waits for it anymore.
export async function picture(poster: Poster, wide: number, ratio: number, on: () => boolean): Promise<Blob | undefined> {
  await posterFonts(poster)
  const canvas = document.createElement('canvas')
  Object.assign(canvas, { width: wide, height: Math.round(wide * ratio) })
  const done = on() && await slowly(typeset(canvas.getContext('2d')!, poster, wide, ratio), on)
  const blob = done ? await new Promise<Blob | null>((then) => canvas.toBlob(then, 'image/jpeg', 0.92)) : null
  canvas.width = 0 // Safari keeps the room for it otherwise.
  return blob ?? undefined
}

// Its address, once the phone has read it. From then on it's there at once wherever it's shown, also on paper.
export async function addressOf(file: Blob, urls: string[]): Promise<string> {
  const img = new Image()
  img.src = URL.createObjectURL(file)
  urls.push(img.src)
  await img.decode()
  return img.src
}

// First as large as the screen shows it, so that it's there at once, and then with 300 dots to the inch
function usePoster({ plated, title, printed, hours, span }: Shown): { url: string; file?: Blob } | undefined {
  const [made, setMade] = useState<{ url: string; file?: Blob }>()
  const { name = '' } = child.value ?? {}
  useEffect(() => {
    if (!plated?.days.length) return
    let on = true
    const urls: string[] = []
    const { ratio, wide } = paperFor(family.value.country)
    const make = async () => {
      for (const width of [900, wide]) {
        const file = await picture({ ...plated, look: look.value, title, name, dates: printed, hours, some: plated.days.length < span }, width, ratio, () => on)
        const url = file && await addressOf(file, urls)
        if (!url || !on) return
        setMade({ url, ...(width === wide && { file }) })
      }
    }
    void make().catch(() => {})
    return () => {
      on = false
      urls.forEach(URL.revokeObjectURL)
    }
  }, [plated, title, printed, name, look.value])
  return made
}

// What's printed, and nothing else on the page. The browser's own Print prints it too.
export function OnPaper({ kind, children }: { kind: string; children: ComponentChildren }) {
  const box = useRef<HTMLDivElement>(undefined)
  useEffect(() => {
    box.current = document.body.appendChild(document.createElement('div'))
    box.current.className = `printed ${kind}`
    box.current.style.setProperty('--high', `${paperFor(family.value.country).high}mm`)
    return () => {
      render(null, box.current!)
      box.current!.remove()
    }
  }, [])
  useEffect(() => render(<>{children}</>, box.current!))
  return null
}

// An app on an iPhone's Home Screen can't save a file by itself: nothing happens, or there's no way back from the page
// that shows it. Pressing and holding a picture always works there.
const { standalone } = navigator as { standalone?: boolean }

export function PosterSheet({ id }: { id: string }) {
  const shown = useShown(id)!
  const made = usePoster(shown)
  const { name = '' } = child.value ?? {}
  const { ratio } = paperFor(family.value.country)
  const lacks = !made?.file && (shown.plated?.days.length === 0 ? book.noDays : book.preparing)
  return (
    <Sheet
      title={ofWhom(whose.value, drawingOf(shown.of))}
      foot={(
        <div class="pair-up">
          {!standalone && <Main as="wide" lacks={lacks} onClick={() => saveFile(made!.file!, fileName(name, shown.title))}>{book.save}</Main>}
          <Main as="wide" lacks={lacks} onClick={() => window.print()}>{book.printIt}</Main>
        </div>
      )}
    >
      <div class="sleeve" style={{ aspectRatio: 1 / ratio }}>
        {made && <img src={made.url} alt={posterOf(name, shown.title, shown.printed)} />}
        {shown.plated?.days.length === 0 && <p>{noPicture(id === 'year' ? undefined : Number(id))}</p>}
      </div>
      {id === 'year' && <InDays show="year" to={firstYear.value.to} />}
      {!shown.all && <p class="note">{book.away}</p>}
      {standalone !== undefined && <p class="note">{book.hold}</p>}
      {made && <OnPaper kind="sleeve"><img src={made.url} alt="" /></OnPaper>}
    </Sheet>
  )
}
