// Line icons on a 24-point square, and the two people's flowers
const lines = {
  bottle: 'M9.2 7.2h5.6M10 7.2V5.4a2 2 0 0 1 4 0v1.8M9.2 7.2c0 1.5-1.7 2-1.7 4v7.3A2.5 2.5 0 0 0 10 21h4a2.5 2.5 0 0 0 2.5-2.5v-7.3c0-2-1.7-2.5-1.7-4M7.6 13h3.2M7.6 16.6h3.2',
  diaper: 'M4.2 5.8h15.6c.7 0 1.2.5 1.2 1.2v3.8a9 8.8 0 0 1-18 0V7c0-.7.5-1.2 1.2-1.2ZM3.1 10.3c4 .2 6.3 3.3 6 8.9M20.9 10.3c-4 .2-6.3 3.3-6 8.9',
  moon: 'M19.6 14.4A8 8 0 0 1 9.6 4.4a8 8 0 1 0 10 10Z',
  sun: 'M8.2 12a3.8 3.8 0 1 0 7.6 0 3.8 3.8 0 1 0-7.6 0M12 3.2v1.6M12 19.2v1.6M3.2 12h1.6M19.2 12h1.6M5.8 5.8l1.1 1.1M17.1 17.1l1.1 1.1M5.8 18.2l1.1-1.1M17.1 6.9l1.1-1.1',
  plus: 'M12 5.5v13M5.5 12h13',
  check: 'm5 12.6 4.6 4.6L19.2 7.4',
  close: 'm6.5 6.5 11 11M17.5 6.5l-11 11',
  earlier: 'm14.5 5.5-6.5 6.5 6.5 6.5',
  later: 'm9.5 5.5 6.5 6.5-6.5 6.5',
  switch: 'M4.5 9h14M15 5.2 18.8 9M19.5 15h-14M9 18.8 5.2 15',
  quick: 'm5 7 6 5-6 5V7ZM13 7l6 5-6 5V7Z',
  today: 'M4 12a8 8 0 1 0 16 0 8 8 0 1 0-16 0M12 7.6V12l2.8 1.8',
  days: 'M5 7h9M5 12h14M5 17h6M18 7h1M15 17h4',
  book: 'M12 6.8C10.2 5.4 7.6 5 4.5 5.2v12.6c3.1-.2 5.7.2 7.5 1.6 1.8-1.4 4.4-1.8 7.5-1.6V5.2C16.4 5 13.8 5.4 12 6.8Zm0 0v12.6',
}
export type IconName = keyof typeof lines

export const Icon = ({ name, size = 24, width = 1.9 }: { name: IconName; size?: number; width?: number }) => (
  <svg
    class="icon" data-icon={name} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width={width}
    stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"
  >
    <path d={lines[name]} pathLength={name === 'check' ? 1 : undefined} />
  </svg>
)

// Robin's has five round petals, and Ash's has eight pointed ones.
const petals = {
  round: { count: 5, d: 'M-1.7-4C-6.6-7.4-7.6-13.6 0-14.6 7.6-13.6 6.6-7.4 1.7-4Z' },
  pointed: { count: 8, d: 'M-1.2-4C-4.4-8-3-11.8 0-15.4 3-11.8 4.4-8 1.2-4Z' },
}
export function Flower({ shape, size = 24 }: { shape: 'round' | 'pointed'; size?: number }) {
  const { count, d } = petals[shape]
  return (
    <svg class="flower" width={size} height={size} viewBox="-16 -16 32 32" fill="currentColor" aria-hidden="true">
      {Array.from({ length: count }, (_, i) => <path key={i} d={d} transform={`rotate(${(360 * i) / count})`} />)}
      <circle r="3.3" />
    </svg>
  )
}
