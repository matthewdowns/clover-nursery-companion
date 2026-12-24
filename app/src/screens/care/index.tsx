// Growth, the page for the doctor, and what to read when it's new or hard. Medicine, temperature and when to call are in everyone.ts.
import type { Sheets } from '../everyone.ts'
import { Expect } from './expect.tsx'
import { Growth } from './growth.tsx'
import { Hard } from './hard.tsx'
import { Sleepy } from './sleepy.tsx'
import { Doctor } from './visit.tsx'

export const careSheets: Sheets = {
  growth: Growth,
  doctor: Doctor,
  expect: Expect,
  hard: Hard,
  sleepy: Sleepy,
}
