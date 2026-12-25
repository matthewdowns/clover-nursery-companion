// What the shared controls say
export const controls = {
  close: 'Close', back: 'Back', backTo: (page: string) => `Back to ${page}`, places: 'Places', point: 'Decimal point', erase: 'Delete last digit',
  when: 'When', typeTime: 'Enter time', dayBefore: 'Previous day', dayAfter: 'Next day', toPm: 'Change to pm', toAm: 'Change to am',
  unreviewed: 'Draft: no doctor has reviewed this page.', unreviewedText: 'Draft: no doctor has reviewed this health information.', forWhom: 'It’s for babies under 3 months in the US.',
} as const
