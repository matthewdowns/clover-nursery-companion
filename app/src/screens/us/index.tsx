// Us: the two of you, and what you keep
import type { ComponentType } from 'preact'
import { useEffect, useState } from 'preact/hooks'
import type { Sheets } from '../everyone.ts'
import { Away } from './away.tsx'
import { First } from './first.tsx'
import { Heart } from './heart.tsx'
import { Letter } from './letter.tsx'
import { PhotoSheet } from './photo.tsx'
import { Notes } from './pinned.tsx'
import { Us } from './place.tsx'
import { Turn } from './turn.tsx'
import { askWho, known } from './who.ts'

const patience = 400 // Milliseconds

// Each of them names the parents. The first one that's ever opened waits a moment, to hear who's a helper.
const named = (One: ComponentType<{ id: string }>) => ({ id }: { id: string }) => {
  const [asked, setAsked] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => setAsked(true), patience)
    void askWho().then(() => setAsked(true))
    return () => clearTimeout(timer)
  }, [])
  return asked || known.value ? <One id={id} /> : null
}

export const usSheets: Sheets = {
  us: named(Us),
  turn: named(Turn),
  away: Away,
  heart: named(Heart),
  letter: named(Letter),
  first: named(First),
  photo: named(PhotoSheet),
  notes: Notes, pinned: Notes,
}
