import { render } from 'preact'
import { Mark } from '../../app/src/ui/flowers.tsx'
import { begin } from './flow.ts'
import { canServe } from './port.ts'
import { Now } from './screens.tsx'
import { placeOf, places, view } from './state.ts'
import { placeWords } from './words.ts'

const Page = () => (
  <>
    <header><Mark /> Clover {canServe() && <p>{placeWords(Math.min(placeOf(view.value) + 1, places), places)}</p>}</header>
    <main data-at={view.value.at}><Now /></main>
  </>
)

render(<Page />, document.body)
if (canServe()) void begin()
