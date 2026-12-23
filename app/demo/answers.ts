// What Clover answers: what was asked for, or an error in its own words
import { error, reply } from '../test/fake.ts'

const errors = {
  bad_request: [400, "That wasn't sound JSON."],
  not_joined: [401, "This phone hasn't joined Clover."],
  ended: [401, "This phone's time with Clover is over. A parent can give it more."],
  not_allowed: [403, "Only a parent's phone can do that."],
  wrong_code: [403, "That code doesn't work."],
  wrong_token: [403, 'That took too long, or was already used. Start again.'],
  refused: [403, 'A parent said no.'],
  hold_button: [403, "Hold Clover's button for 10 seconds, until both flowers turn blue. Then try again."],
  not_found: [404, "There's nothing here."],
  full: [409, "Clover is full. It's still on this phone."],
  joined: [409, 'This phone has already joined.'],
  last_parent: [409, "This is the only parent's phone. Let another parent in first."],
  no_time: [409, "Clover doesn't know the time yet, so a code would never run out. Set its clock first."],
  too_many: [413, 'Send at most 50 changes.'],
  wait: [429, 'Too many wrong codes. Wait a minute.'],
  starting: [503, 'Clover is starting. Try again in a moment.'],
  erasing: [503, 'Clover is starting over. Try again in a minute.'],
  damaged: [503, "Clover can show its log but can't add to it. See its health page."],
  not_saved: [507, "Clover couldn't save that. It's still on this phone."],
} as const
const waits: Partial<Record<keyof typeof errors, number>> = { wait: 60, starting: 2, erasing: 5 }

export const yes = (body: object) => reply(200, body)
export const no = (code: keyof typeof errors, say: string = errors[code][1]) =>
  error(errors[code][0], code, say, code in waits ? { 'Retry-After': String(waits[code]) } : {})
