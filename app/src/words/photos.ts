export const photoWords = {
  alt: 'Photo',
  elsewhere: (name = '') => (name ? `Photo on ${name}’s phone` : 'Photo on another phone'),
  stays: 'Photos are stored on this phone only. Location data is removed.',
  wrong: {
    unreadable: 'Can’t open this photo',
    notKept: 'Photo not saved. This phone may be full, or you may be using private browsing.',
    notSaved: 'Photo not saved',
  },
} as const
