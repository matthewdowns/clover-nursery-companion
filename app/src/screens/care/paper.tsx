// The page for the doctor on A4 or US Letter. It's in the page while the screen is open, so the browser's own Print
// prints it too. An ordinary visit fits one page, with lines to write on. More than that goes on to further pages,
// because nothing is left out.
import { render } from 'preact'
import { useEffect, useRef } from 'preact/hooks'
import { child, local, now } from '../../state.ts'
import * as words from '../../words/care.ts'
import { fullAge } from '../../words/time.ts'
import type { Fact, Facts } from './facts.ts'
import { Numbers } from './visit.tsx'

interface Props {
  facts: Facts
  questions: readonly string[]
  since: string
}
export function Paper(props: Props) {
  const page = useRef<HTMLDivElement>(undefined)
  useEffect(() => {
    page.current = document.body.appendChild(document.createElement('div'))
    page.current.className = 'printed care'
    return () => {
      render(null, page.current!)
      page.current!.remove()
    }
  }, [])
  useEffect(() => render(<Page {...props} />, page.current!))
  return null
}

const List = ({ title, all }: { title: string; all: readonly Fact[] }) => (
  <section>
    <h2>{title}</h2>
    {all.length ? <ul>{all.map((one) => <li key={one.id}><b>{one.what}</b> {one.when}</li>)}</ul> : <p>{words.noneSince}</p>}
  </section>
)

function Page({ facts, questions, since }: Props) {
  const { born, due = null } = child.value ?? {}
  const each = Math.max(9, Math.min(17, 64 / questions.length)) // Millimetres, with room to write while there are few
  return (
    <article style={{ '--each': each }}>
      <header>
        <h1>{facts.name}</h1>
        <p>{facts.born !== undefined && <>{words.bornOn(facts.born, local.value)}<br />{born && fullAge({ born, due }, now.value, local.value)}</>}</p>
      </header>
      {questions.length > 0 && <section class="ask"><h2>{words.questions}</h2><ol>{questions.map((one, i) => <li key={i}>{one}</li>)}</ol></section>}
      <Numbers {...facts} />
      <p class="since">{`${words.since} ${since}`}</p>
      <div class="lists">
        <List title={words.crying} all={facts.crying} />
        <List title={words.medicines} all={facts.medicines} />
        <List title={words.temperatures} all={facts.temperatures} />
        <List title={words.sizes} all={facts.sizes} />
      </div>
      <div class="room"><div>{Array.from({ length: 24 }, (_, i) => <i key={i} />)}</div></div>
      <footer>{words.paperFoot(now.value, local.value)}</footer>
    </article>
  )
}
