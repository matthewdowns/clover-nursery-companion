// What Clover answers: what was asked for, or an error in its own words
import { error, reply } from '../test/fake.ts'

const errors = {
  bad_request: [400, 'Invalid JSON.'],
  not_joined: [401, "This phone hasn't joined Clover."],
  ended: [401, 'Access to Clover has ended. A parent can extend it.'],
  not_allowed: [403, "This needs a parent's phone."],
  wrong_code: [403, 'Wrong code, or it was already used.'],
  wrong_token: [403, 'This request has expired. Start again.'],
  refused: [403, 'Request declined.'],
  hold_button: [403, "Hold Clover's button for 10 seconds, until both flowers turn blue. Then try again."],
  not_found: [404, 'Not found.'],
  full: [409, "Not saved. Clover's storage is full."],
  joined: [409, 'This phone has already joined.'],
  last_parent: [409, "The last parent's phone can't be removed."],
  no_time: [409, "Clover's clock isn't set. Set it first, so the code can expire."],
  too_many: [413, 'Send up to 50 changes at a time.'],
  wait: [429, 'Too many attempts. Try again in a minute.'],
  starting: [503, 'Clover is starting up. Try again in a few seconds.'],
  erasing: [503, 'Clover is being reset. Try again in a few minutes.'],
  damaged: [503, "Clover can't save new entries. Open the Clover app for details."],
  not_saved: [507, 'Not saved. Try again.'],
} as const
const waits: Partial<Record<keyof typeof errors, number>> = { wait: 60, starting: 2, erasing: 5 }

export const yes = (body: object) => reply(200, body)
export const no = (code: keyof typeof errors, say: string = errors[code][1]) =>
  error(errors[code][0], code, say, code in waits ? { 'Retry-After': String(waits[code]) } : {})
