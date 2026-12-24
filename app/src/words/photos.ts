export const photoWords = {
  alt: 'Photo',
  elsewhere: (name = '') => (name ? `Photo on ${name}’s phone` : 'Photo on another phone'),
  // `to` is the other parent, if there is one.
  stays: (to: string) => `Photos stay on this phone. ${to ? `${to} can’t see them until you share them. ` : ''}What’s saved doesn’t say where a photo was taken.`,
  wrong: {
    unreadable: 'Can’t open this photo',
    notKept: 'Photo not saved. This phone may be full, or you may be using private browsing.',
    notSaved: 'Photo not saved',
  },
} as const
