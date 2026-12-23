// The foods of a baby, out of the words in their entries
import type { Entry } from '../../core/index.ts'

type Meal = Entry<'solids'>
export const same = (food: string) => food.toLowerCase()

export function foodsOf(words: string): string[] {
  const all = new Map<string, string>()
  for (const one of words.split(/[,\n]/)) {
    const food = one.trim()
    if (food && !all.has(same(food))) all.set(same(food), food)
  }
  return [...all.values()]
}
export const joined = (foods: readonly string[]) => foods.map((one, i) => (i ? one : one.charAt(0).toUpperCase() + one.slice(1))).join(', ')

// What they had lately, the latest first
export function known(meals: readonly Meal[], most: number): string[] {
  const latest = [...meals].sort((a, b) => b.at - a.at).flatMap((one) => foodsOf(one.d.foods ?? ''))
  return foodsOf(latest.join(',')).slice(0, most)
}

// The foods in this meal that no meal had before
export function firsts(meal: Meal, meals: readonly Meal[]): string[] {
  const before = new Set(meals.filter((one) => one.id !== meal.id && one.at < meal.at).flatMap((one) => foodsOf(one.d.foods ?? '').map(same)))
  return foodsOf(meal.d.foods ?? '').filter((one) => !before.has(same(one)))
}
