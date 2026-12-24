// Settings: what the family chose, and what this phone did
import type { ComponentType } from 'preact'
import { useEffect } from 'preact/hooks'
import { may } from '../../state.ts'
import { shut, swap } from '../../ui/route.ts'
import type { Sheets } from '../everyone.ts'
import { seldom } from '../later.tsx'
import { Contacts } from './contacts.tsx'
import { Family } from './family.tsx'
import { First } from './first.tsx'
import { How } from './how.tsx'
import { Lights } from './lights.tsx'
import { Look } from './look.tsx'
import { Own } from './own.tsx'
import { People } from './people.tsx'
import { PersonPage } from './person.tsx'
import { Sensor } from './sensor.tsx'
import { Track } from './track.tsx'

const pages: Record<string, ComponentType<{ of: string }>> = {
  '': First, family: Family, contacts: Contacts, how: How, people: People, person: PersonPage, track: Track, own: Own, look: Look, lights: Lights, sensor: Sensor, key: seldom('Key'),
}
const elsewhere = ['clover', 'data']

function Leave({ to }: { to: string | undefined }) {
  useEffect(() => (to ? swap(to) : shut()), [])
  return null
}

export const settingsSheets: Sheets = {
  settings: ({ id }) => {
    const [name = '', of = ''] = id.split('/')
    const Page = pages[name]
    // A helper has no settings.
    return may.value || !Page ? <Leave to={!may.value && elsewhere.includes(name) ? name : undefined} /> : <Page of={of} />
  },
}
