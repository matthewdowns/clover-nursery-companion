// The paper that a family's printer is likely to hold: how high it is for its width, and how many dots go across it at
// 300 to the inch. A page of the printed Book is 182 mm wide, and fits every browser when it's this many mm high.
// Safari has the least room for it, because it enlarges a page until it's as wide as the paper.
export interface Paper { name: string; ratio: number; wide: number; high: number }

export const papers = { a4: { name: 'A4', ratio: 297 / 210, wide: 2480, high: 264 }, letter: { name: 'US\u00a0Letter', ratio: 11 / 8.5, wide: 2550, high: 240 } } satisfies Record<string, Paper>
const letter = ['US', 'CA', 'MX', 'PH', 'CO', 'VE', 'CL', 'CR', 'GT', 'PA', 'DO', 'SV', 'NI', 'PR']
export const paperFor = (country: string | null): Paper => papers[!country || letter.includes(country) ? 'letter' : 'a4']
