export const photoWords = {
  alt: 'Photo',
  elsewhere: (name = '') => (name ? `Photo on ${name}’s phone` : 'Photo on another phone'),
  stays: 'Photos are stored on this phone only. Location data is removed.',
  wrong: {
    unreadable: 'Can’t open this photo.',
    notKept: 'Couldn’t store the photo. This phone may be full, or this may be a private window.',
    notSaved: 'Photo not saved.',
  },
} as const
