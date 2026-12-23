// Where home is, how people count there, and who to call
import { useState } from 'preact/hooks'
import { several } from '../../children.ts'
import { american, contactsOf, metric, type Units } from '../../core/index.ts'
import { child, clover, family } from '../../state.ts'
import { and, closed, countIn, country, doctor, doctors, isHome, keep, later, number, thatsRight, turnInto, unitWords } from '../../words/join.ts'
import { Ask } from './ask.tsx'
import type { Step } from './me.tsx'
import { unitsIn } from './rules.ts'

// Every country and region with a code of its own, as ISO 3166 has them
const codes = 'ADAEAFAGAIALAMAOARASATAUAWAXAZBABBBDBEBFBGBHBIBJBLBMBNBOBQBRBSBTBWBYBZCACCCDCFCGCHCICKCLCMCNCOCRCUCVCWCXCYCZDEDJDKDMDODZECEEEGEHERESETFIFJFKFMFOFRGAGBGDGEGFGGGHGIGLGMGNGPGQGRGTGUGWGYHKHNHRHTHUIDIEILIMINIOIQIRISITJEJMJOJPKEKGKHKIKMKNKPKRKWKYKZLALBLCLILKLRLSLTLULVLYMAMCMDMEMFMGMHMKMLMMMNMOMPMQMRMSMTMUMVMWMXMYMZNANCNENFNGNINLNONPNRNUNZOMPAPEPFPGPHPKPLPMPNPRPSPTPWPYQARERORSRURWSASBSCSDSESGSHSISJSKSLSMSNSOSRSSSTSVSXSYSZTCTDTGTHTJTKTLTMTNTOTRTTTVTWTZUAUGUSUYUZVAVCVEVGVIVNVUWFWSYEYTZAZMZW'.match(/../g)!

const guess = () => new Intl.Locale(navigator.language).maximize().region ?? 'US'

export function Place({ done }: Step) {
  const [home, setHome] = useState(family.value.country ?? guess())
  const [units, setUnits] = useState<Units>(clover.single('units') ? clover.units.value : unitsIn(home))
  const names = new Intl.DisplayNames(navigator.language, { type: 'region' })
  const all = codes.map((code) => ({ code, name: names.of(code) ?? code })).sort((a, b) => a.name.localeCompare(b.name))
  const move = (to: string) => {
    setHome(to)
    setUnits(unitsIn(to))
  }
  const save = () => {
    void clover.share('family', { country: home })
    void clover.share('units', { ...units })
    done()
  }
  const unit = <K extends keyof Units>(name: K) => {
    const other = units[name] === metric[name] ? american[name] : metric[name]
    return <button class="word" aria-label={turnInto(unitWords[units[name]], unitWords[other])} onClick={() => setUnits({ ...units, [name]: other })}>{unitWords[units[name]]}</button>
  }
  return (
    <Ask title={isHome} answers={<button class="main" onClick={save}>{thatsRight}</button>}>
      <div class="body">
        <label class="picked">
          <span>{names.of(home)}</span>
          <select aria-label={country} value={home} onChange={(e) => move(e.currentTarget.value)}>{all.map((one) => <option key={one.code} value={one.code}>{one.name}</option>)}</select>
        </label>
        <p class="counting">{countIn} <span>{unit('volume')},</span> <span>{unit('weight')},</span> {unit('length')} {and} <span>{unit('temperature')}.</span></p>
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
    <label class="phone"><span>{name}</span><input type="tel" value={value} placeholder={number} maxLength={30} enterKeyHint="done" autoComplete="off" onInput={(e) => set(e.currentTarget.value)} /></label>
  )
  return (
    <Ask
      title={doctors(child.value?.name ?? '', several.value)}
      answers={one.trim() || other.trim() ? <button class="main" onClick={save}>{keep}</button> : <button class="main" onClick={done}>{later}</button>}
    >
      <div class="body">{field(doctor, one, setOne)}{field(closed, other, setOther)}</div>
    </Ask>
  )
}
