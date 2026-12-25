// Where home is, and how people count there
import { useState } from 'preact/hooks'
import { american, membersOf, metric, type Units } from '../../core/index.ts'
import { clover, family } from '../../state.ts'
import { Choice } from '../../ui/kit.tsx'
import { open } from '../../ui/route.ts'
import * as words from '../../words/join.ts'
import { Ask } from './ask.tsx'
import type { Step } from './me.tsx'
import { unitsIn } from './rules.ts'

// Every country and region with a code of its own, as ISO 3166 has them
const codes = 'ADAEAFAGAIALAMAOARASATAUAWAXAZBABBBDBEBFBGBHBIBJBLBMBNBOBQBRBSBTBWBYBZCACCCDCFCGCHCICKCLCMCNCOCRCUCVCWCXCYCZDEDJDKDMDODZECEEEGEHERESETFIFJFKFMFOFRGAGBGDGEGFGGGHGIGLGMGNGPGQGRGTGUGWGYHKHNHRHTHUIDIEILIMINIOIQIRISITJEJMJOJPKEKGKHKIKMKNKPKRKWKYKZLALBLCLILKLRLSLTLULVLYMAMCMDMEMFMGMHMKMLMMMNMOMPMQMRMSMTMUMVMWMXMYMZNANCNENFNGNINLNONPNRNUNZOMPAPEPFPGPHPKPLPMPNPRPSPTPWPYQARERORSRURWSASBSCSDSESGSHSISJSKSLSMSNSOSRSSSTSVSXSYSZTCTDTGTHTJTKTLTMTNTOTRTTTVTWTZUAUGUSUYUZVAVCVEVGVIVNVUWFWSYEYTZAZMZW'.match(/../g)!

const guess = () => new Intl.Locale(navigator.language).maximize().region ?? 'US'

export function countries() {
  const names = new Intl.DisplayNames(navigator.language, { type: 'region' })
  const nameOf = (code: string) => names.of(code) ?? code
  return { nameOf, all: codes.map((code) => ({ code, name: nameOf(code) })).sort((a, b) => a.name.localeCompare(b.name)) }
}

// "ounces, pounds, inches and °F". A tap on one turns it into the other.
export function Counting({ units, onChange }: { units: Units; onChange: (units: Units) => void }) {
  const unit = <K extends keyof Units>(name: K) => {
    const other = units[name] === metric[name] ? american[name] : metric[name]
    return <button class="word" aria-label={words.turnInto(words.unitWords[units[name]], words.unitWords[other])} onClick={() => onChange({ ...units, [name]: other })}>{words.unitWords[units[name]]}</button>
  }
  return <><span>{unit('volume')},</span> <span>{unit('weight')},</span> {unit('length')} {words.and} {unit('temperature')}</>
}

const choices = { volume: ['oz', 'ml'], weight: ['lb', 'kg'], length: ['in', 'cm'], temperature: ['F', 'C'] } as const satisfies { [K in keyof Units]: readonly Units[K][] }
export const UnitChoices = ({ units, onChange }: { units: Units; onChange: (units: Units) => void }) => (
  <>{(Object.keys(choices) as (keyof Units)[]).map((name) => (
    <Choice key={name} title={words.unitsFor[name]} options={choices[name].map((value) => ({ value: value as string, name: words.unitWords[value] }))} value={units[name]} onChange={(one) => onChange({ ...units, [name]: one })} />
  ))}</>
)

// What's guessed from the phone, until somebody says otherwise
const homeOf = () => family.value.country ?? guess()
const countsIn = () => (clover.single('units') ? clover.units.value : unitsIn(homeOf()))
const saveHome = (country: string, units: Units) => {
  void clover.share('family', { country })
  void clover.share('units', { ...units })
}

// The last page of setting up: how this family counts, and what Clover is and isn't
export function Truths({ done, go }: Step & { go: (step: 'place') => void }) {
  const [home, units] = [homeOf(), countsIn()]
  const { nameOf } = countries()
  const start = () => {
    if (family.value.country !== home || !clover.single('units')) saveHome(home, units)
    // Settings has the other ways, such as a tube.
    if (!membersOf(clover.single('family')).feeds) void clover.share('family', { feeds: 'both' })
    done()
  }
  return (
    <Ask title={words.truths} answers={<><button class="main" onClick={start}>{words.begin}</button><button class="other" onClick={() => open('join')}>{words.addParent}</button></>} bare>
      <button class="card home" onClick={() => go('place')}>
        <span><b>{nameOf(home)}</b> <small>{words.counts(units)}</small></span> <em>{words.change}<span class="unseen"> {words.isHome}</span></em>
      </button>
      <div class="card truths">{words.theTruths.map(([truth, more]) => <p key={truth}><strong>{truth}</strong> {more}</p>)}</div>
    </Ask>
  )
}

export function Place({ done }: Step) {
  const [home, setHome] = useState(homeOf)
  const [units, setUnits] = useState<Units>(countsIn)
  const { nameOf, all } = countries()
  const move = (to: string) => {
    setHome(to)
    setUnits(unitsIn(to))
  }
  const save = () => {
    saveHome(home, units)
    done()
  }
  return (
    <Ask title={words.isHome} why={words.homeSets} answers={<button class="main" onClick={save}>{words.keep}</button>}>
      <div class="dayof">
        <span aria-hidden="true">{words.country}</span>
        <label class="calendar answered"><span>{nameOf(home)}</span><select aria-label={words.country} value={home} onChange={(e) => move(e.currentTarget.value)}>{all.map((one) => <option key={one.code} value={one.code}>{one.name}</option>)}</select></label>
      </div>
      <UnitChoices units={units} onChange={setUnits} />
    </Ask>
  )
}
