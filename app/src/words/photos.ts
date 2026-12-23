export const photoWords = {
  alt: 'A photo',
  elsewhere: (name = '') => (name ? `A photo on ${name}’s phone` : 'A photo on another phone'),
  stays: 'Photos stay on this phone, without the place where they were taken.',
  wrong: {
    unreadable: 'This phone can’t read that photo.',
    notKept: 'This phone didn’t keep the photo. It may be full, or this may be a private window.',
    notSaved: 'The photo isn’t saved.',
  },
} as const
