// The page for a helper. It's one page, in the order someone wonders who is alone with the baby and has never seen this
// app: is everything alright, what do I press, how do they do this, whom do I call.
import { several } from '../../children.ts'
import { look } from '../../state.ts'
import { Both } from './both.tsx'
import { Calls } from './calls.tsx'
import { Hero } from './hero.tsx'
import { Letter } from './letter.tsx'
import { Stripes } from './stripes.tsx'

export const Helper = () => (
  <main class="pane helper">
    <div class="scroll">
      {several.value ? <Both key={look.value} /> : look.value === 'blocks' ? <Stripes /> : <Hero key={look.value} />}
      <Letter />
    </div>
    <Calls />
  </main>
)
