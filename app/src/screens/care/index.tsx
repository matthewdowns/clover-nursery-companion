// Medicine, temperature, growth, the page for the doctor, and what to read when it's new or hard
import type { Sheets } from '../rest.ts'
import { Notes } from '../helper/howto.tsx'
import { Expect } from './expect.tsx'
import { Growth } from './growth.tsx'
import { Hard } from './hard.tsx'
import { Signs } from './signs.tsx'
import { Sleepy } from './sleepy.tsx'
import { Doctor } from './visit.tsx'
import { Medicine } from './medicine.tsx'
import { Temperature } from './temperature.tsx'

export const careSheets: Sheets = {
  medicine: Medicine,
  temperature: Temperature,
  growth: Growth,
  doctor: Doctor,
  expect: Expect,
  hard: Hard,
  sleepy: Sleepy,
  signs: Signs,
  howto: Notes,
}
