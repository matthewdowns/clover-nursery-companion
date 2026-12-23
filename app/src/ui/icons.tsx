// Line icons on a 24-point square, and people's flowers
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
  search: 'M4.6 10.8a6.2 6.2 0 1 0 12.4 0 6.2 6.2 0 1 0-12.4 0M15.3 15.3 19.8 19.8',
  switch: 'M4.5 9h14M15 5.2 18.8 9M19.5 15h-14M9 18.8 5.2 15',
  quick: 'm5 7 6 5-6 5V7ZM13 7l6 5-6 5V7Z',
  today: 'M4 12a8 8 0 1 0 16 0 8 8 0 1 0-16 0M12 7.6V12l2.8 1.8',
  days: 'M5 7h9M5 12h14M5 17h6M18 7h1M15 17h4',
  pump: 'M4.6 4.4 10 7.2M4.6 4.4c-1 2.4-.7 5 .7 7L10 10.6M10 6.6h4.4v4.6H10ZM8.6 14.4h7.2v4a2.2 2.2 0 0 1-2.2 2.2h-2.8a2.2 2.2 0 0 1-2.2-2.2v-4ZM12.2 11.2v3.2',
  solids: 'M3.8 11.4h16.4a8 8 0 0 1-5 7.4H8.8a8 8 0 0 1-5-7.4ZM13.4 11.2l4.8-6.6',
  bath: 'M3.4 12.4h17.2v1.2a5 5 0 0 1-5 5H8.4a5 5 0 0 1-5-5v-1.2ZM6.2 12.4V6.3a1.9 1.9 0 0 1 3.7-.6M7.6 18.6 6.8 20.2M16.4 18.6l.8 1.6',
  tummy: 'M14.2 8.9a2.8 2.8 0 1 0 5.6 0 2.8 2.8 0 1 0-5.6 0M3.6 15.8c3.6.2 6-.4 7.7-2.3.8-.9 1.8-1.4 3-1.5M14.4 12.2l1.3 3.8M3.6 19.4h16.8',
  medicine: 'M6.7 17.3a4.2 4.2 0 0 1 0-6l4.6-4.6a4.2 4.2 0 0 1 6 6l-4.6 4.6a4.2 4.2 0 0 1-6 0ZM9 9l6 6',
  temperature: 'M14.4 13.5V6a2.4 2.4 0 0 0-4.8 0v7.5a4.3 4.3 0 1 0 4.8 0ZM12 9.6v7.4',
  note: 'm4.8 19.2 1-4L15.6 5.4a2 2 0 0 1 2.8 0l.2.2a2 2 0 0 1 0 2.8L8.8 18.2l-4 1ZM13.6 7.4l3 3',
  photo: 'M6.6 5h10.8A2.6 2.6 0 0 1 20 7.6v8.8a2.6 2.6 0 0 1-2.6 2.6H6.6A2.6 2.6 0 0 1 4 16.4V7.6A2.6 2.6 0 0 1 6.6 5ZM4.4 16.4l4.4-4.4 6.6 6.8M13 16.2l2.6-2.4 4 3.6M15.4 9v.1',
  heart: 'M12 19.8C6.8 16.2 3.8 13 3.8 9.6A4.3 4.3 0 0 1 12 7.7a4.3 4.3 0 0 1 8.2 1.9c0 3.4-3 6.6-8.2 10.2Z',
  walk: 'M3.8 5.2H6l2 8h10a7.4 7.4 0 0 0-7.4-7.8v7.8M7.6 18a1.6 1.6 0 1 0 3.2 0 1.6 1.6 0 1 0-3.2 0M14.6 18a1.6 1.6 0 1 0 3.2 0 1.6 1.6 0 1 0-3.2 0',
  past: 'M4.8 9A8 8 0 1 1 4 12.8M4.6 4.8V9h4.2M12 8.2v4.6l3 1.6',
  erase: 'M8.4 6.2h9.2A2.2 2.2 0 0 1 19.8 8.4v7.2a2.2 2.2 0 0 1-2.2 2.2H8.4L3.4 12l5-5.8ZM11 9.6l4.8 4.8M15.8 9.6 11 14.4',
  drop: 'M12 3.6c3.4 4 5.4 7 5.4 9.9a5.4 5.4 0 0 1-10.8 0c0-2.9 2-5.9 5.4-9.9Z',
  warning: 'M12 4.4 21 19.6H3L12 4.4ZM12 10v4.2M12 17v.1',
  apart: 'M4.6 10.2a11 11 0 0 1 4-2.4M19.4 10.2a11 11 0 0 0-6-2.9M7.6 13.6a7 7 0 0 1 3-1.6M12 17.6v.1M4 4l16 16',
  call: 'M7.2 4.2 9.4 8.6 7.5 10.4a12.4 12.4 0 0 0 6.1 6.1l1.8-1.9 4.4 2.2v2.4a1.9 1.9 0 0 1-2 1.9C10.300 20.600 3.400 13.700 2.900 6.200a1.900 1.900 0 0 1 1.900-2Z',
  own: 'M5.6 12a6.4 6.4 0 1 0 12.8 0 6.4 6.4 0 1 0-12.8 0M12 9.6v4.8M9.6 12h4.8',
  star: 'm12 3.8 2.4 5.5 6 .6-4.5 4 1.3 5.8L12 16.7l-5.2 3 1.3-5.8-4.5-4 6-.6L12 3.8Z',
  pin: 'M8.8 4.2h6.4l-1 5.6 3.4 3.6H6.4L9.8 9.8l-1-5.6ZM12 13.4V20',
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

// Everyone picks a shape: five round petals, or eight pointed ones. They look like the ones in the housing.
export const petals = {
  round: { count: 5, d: 'M0-4.6C-1.6-4.7-2.5-5.1-3-6.1-4.6-8.3-6.7-10.4-7.4-11.6-7.7-13.3-5.9-14.6-3.9-14.9-2.2-15.2-.9-14.8 0-14 .9-14.8 2.2-15.2 3.9-14.9 5.9-14.6 7.7-13.3 7.4-11.6 6.7-10.4 4.6-8.3 3-6.1 2.5-5.1 1.6-4.7 0-4.6Z' },
  pointed: { count: 8, d: 'M0-4.6C-1.1-4.6-1.6-5-1.9-5.8-2.7-7.8-3.9-9.6-4.3-11.2-3-12.7-1.2-14.2 0-15.7 1.2-14.2 3-12.7 4.3-11.2 3.9-9.6 2.7-7.8 1.9-5.8 1.6-5 1.1-4.6 0-4.6Z' },
}
export const Petals = ({ shape }: { shape: keyof typeof petals }) => (
  <>{Array.from({ length: petals[shape].count }, (_, i) => <path key={i} d={petals[shape].d} transform={`rotate(${(360 * i) / petals[shape].count})`} />)}</>
)
export const Flower = ({ shape, size = 24 }: { shape: 'round' | 'pointed'; size?: number }) => (
  <svg class="flower" width={size} height={size} viewBox="-16 -16 32 32" fill="currentColor" aria-hidden="true"><Petals shape={shape} /><circle r="3.2" /></svg>
)
