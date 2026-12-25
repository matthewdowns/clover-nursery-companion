// A sheet about Clover or its records: what's true now in large letters, under it what helps to know, and then a picture
import type { ComponentChildren } from 'preact'
import { useEffect, useRef } from 'preact/hooks'
import { Card } from '../../ui/kit.tsx'
import { Sheet } from '../../ui/sheet.tsx'
import { unbroken } from '../../words/clover.ts'

export interface Told {
  say: string // Each sentence gets lines of its own.
  more?: string | undefined
  quiet?: boolean // It changes all the time, so nobody has it read out each time.
  foot?: ComponentChildren
  children?: ComponentChildren
}

export const Said = ({ say, quiet = false }: Pick<Told, 'say' | 'quiet'>) => (
  <span class="in-lines" aria-live={quiet ? 'off' : 'polite'}>{unbroken(say).split(/(?<=[.?]) (?=\p{Lu})/u).map((one, i) => <span key={i}>{one} </span>)}</span>
)

// People read it here and type it on a computer, so a line only ends where there's a space.
export const Command = ({ words }: { words: string }) => <code class="copied">{words.split(' ').flatMap((one, i) => [i ? ' ' : '', <span class="unsplit">{one}</span>])}</code>

// The same as a page, for a phone that isn't on this Clover yet, or not any longer
export function OnPage({ say, more, quiet = false, foot, children }: Told) {
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => heading.current!.focus({ preventScroll: true }), []) // The button that led here is gone.
  return (
    <main class="place telling on-page">
      <h1 tabIndex={-1} ref={heading}><Said say={say} quiet={quiet} /></h1>
      {more && <p class="tells" role="status">{unbroken(more)}</p>}
      {children}
      <div class="ways-on">{foot}</div>
    </main>
  )
}

// The same as one of the pages that open full height: its name on top, and what's true now on the first card
export const Page = ({ title, say, more, act, children }: Omit<Told, 'foot' | 'quiet'> & { title: string; act?: ComponentChildren }) => (
  <Sheet page title={title} kind="telling">
    {say && <Card><div role="status"><h3>{unbroken(say)}</h3>{more && <p>{unbroken(more)}</p>}</div>{act}</Card>}
    {children}
  </Sheet>
)

export const Telling = ({ say, more, quiet = false, foot, children }: Told) => (
  <Sheet title={<Said say={say} quiet={quiet} />} kind="telling" foot={foot}>
    {more && <p class="tells" role="status">{unbroken(more)}</p>}
    {children}
  </Sheet>
)
