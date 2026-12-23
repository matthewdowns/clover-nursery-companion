// The paper that a family's printer is likely to hold: how high it is for its width, and how many dots go across it at
// 300 to the inch
export interface Paper { ratio: number; wide: number }

export const papers = { a4: { ratio: 297 / 210, wide: 2480 }, letter: { ratio: 11 / 8.5, wide: 2550 } } satisfies Record<string, Paper>
const letter = ['US', 'CA', 'MX', 'PH', 'CO', 'VE', 'CL', 'CR', 'GT', 'PA', 'DO', 'SV', 'NI', 'PR']
export const paperFor = (country: string | null): Paper => papers[!country || letter.includes(country) ? 'letter' : 'a4']
