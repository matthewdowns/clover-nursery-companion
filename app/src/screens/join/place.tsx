// Where home is, how people count there, and who to call
import { useState } from 'preact/hooks'
import { american, contactsOf, metric, type Units } from '../../core/index.ts'
import { clover, family } from '../../state.ts'
import { and, closed, countIn, country, doctor, doctors, doctorsWhy, homeSets, isHome, keep, later, number, thatsRight, turnInto, unitWords } from '../../words/join.ts'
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
    return <button class="word" aria-label={turnInto(unitWords[units[name]], unitWords[other])} onClick={() => onChange({ ...units, [name]: other })}>{unitWords[units[name]]}</button>
  }
  return <><span>{unit('volume')},</span> <span>{unit('weight')},</span> {unit('length')} {and} {unit('temperature')}</>
}

export function Place({ done }: Step) {
  const [home, setHome] = useState(family.value.country ?? guess())
  const [units, setUnits] = useState<Units>(clover.single('units') ? clover.units.value : unitsIn(home))
  const { nameOf, all } = countries()
  const move = (to: string) => {
    setHome(to)
    setUnits(unitsIn(to))
  }
  const save = () => {
    void clover.share('family', { country: home })
    void clover.share('units', { ...units })
    done()
  }
  return (
    <Ask title={isHome} why={homeSets} answers={<button class="main" onClick={save}>{thatsRight}</button>}>
      <div class="body">
        <label class="picked">
          <span>{nameOf(home)}</span>
          <select aria-label={country} value={home} onChange={(e) => move(e.currentTarget.value)}>{all.map((one) => <option key={one.code} value={one.code}>{one.name}</option>)}</select>
        </label>
        <p class="counting"><small>{countIn}</small> <Counting units={units} onChange={setUnits} /></p>
      </div>
    </Ask>
  )
}

export function Doctors({ done }: Step) {
  const had = contactsOf(clover.single('contacts'))
  const [one, setOne] = useState(had.doctor?.phone ?? '')
  const [other, setOther] = useState(had.outOfHours?.phone ?? '')
  const save = () => {
    void clover.share('contacts', { doctor: { name: had.doctor?.name ?? '', phone: one.trim() }, outOfHours: { name: had.outOfHours?.name ?? '', phone: other.trim() } })
    done()
  }
  const field = (name: string, value: string, set: (words: string) => void) => (
    <label class="phone">
      <span>{name}</span>
      <input type="tel" value={value} placeholder={number} maxLength={30} enterKeyHint="done" autoComplete="off" style={{ '--letters': String((value || number).length) }} onInput={(e) => set(e.currentTarget.value)} />
    </label>
  )
  return (
    <Ask
      title={doctors} why={doctorsWhy}
      answers={one.trim() || other.trim() ? <button class="main" onClick={save}>{keep}</button> : <button class="main" onClick={done}>{later}</button>}
    >
      <div class="body">{field(doctor, one, setOne)}{field(closed, other, setOther)}</div>
    </Ask>
  )
}
