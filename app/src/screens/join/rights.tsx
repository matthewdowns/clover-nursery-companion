// What a helper can do, and for how long: as they're invited, and later on their own page
import { lineAt } from '../../day/line.ts'
import { clover, flowers, items, local, now } from '../../state.ts'
import { Card, Choice, Row, Toggle } from '../../ui/kit.tsx'
import { open } from '../../ui/route.ts'
import * as words from '../../words/join.ts'
import { clockTime } from '../../words/time.ts'
import { endOf, mays, type Length, type May } from './rules.ts'

const lengthNames = Object.keys(words.lengths) as Length[]
export const endsAt = (length: Length) => endOf(length, lineAt(now.value, clover.zone.value).utc, clover.dayStart.value)

const offered = () => (Object.keys(mays) as May[]).filter((one) => (one === 'lights' ? flowers.value.length : one === 'custom' ? items.value.length : true))
// "Feeds and bottles, diapers, sleep"
export const mayInWords = (may: readonly May[]) => words.listOfMay(offered().filter((one) => may.includes(one)))

// `isIn` when this changes what they have. Without a length, it ends when it did.
export const Ends = ({ name, length, isIn, onChange }: { name: string; length: Length | undefined; isIn?: boolean; onChange: (length: Length) => void }) => (
  <div class="lasts">
    <Choice title={isIn ? words.howLongNow(name) : words.howLong(name)} options={lengthNames.map((value) => ({ value, name: words.lengths[value](clockTime(endsAt('day')!, local.value)) }))} value={length} onChange={onChange} />
    {length === 'open' && <p class="note">{words.noEnd}</p>}
  </div>
)

// The eight as switches, and what follows whatever is switched on
export const Mays = ({ may, onChange }: { may: readonly May[]; onChange: (may: May[]) => void }) => (
  <>{offered().map((one) => <Toggle key={one} name={words.mayWords[one]} on={may.includes(one)} onChange={(on) => onChange(on ? [...may, one] : may.filter((is) => is !== one))} />)}</>
)
export function Sees({ may, name }: { may: readonly May[]; name: string | undefined }) {
  const [sees, never] = words.helperSees(name, may.includes('notes'))
  return <><p class="note">{sees}</p><p class="note">{never}</p></>
}
export const CareNotes = () => <Card><Row name={words.careNotes} note={words.careNotesWhy} onClick={() => open('settings/how')} /></Card>
