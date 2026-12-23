import { start } from './app.tsx'
import { openClover } from './core/index.ts'

start(await openClover(), document.getElementById('app')!)
