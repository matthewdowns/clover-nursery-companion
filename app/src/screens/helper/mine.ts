// What this helper wrote down in the past day. Clover keeps an entry to the family once somebody else has changed it.
import { computed } from '@preact/signals'
import { canChange, entries, now } from '../../state.ts'

export const mine = computed(() => entries.value.filter((one) => canChange(one) && now.value - (one.loggedAt ?? one.at) < 86400))
