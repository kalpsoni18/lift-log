import type { Meal, Nutrition } from './plan';

const dow = (date: string) => new Date(date + 'T12:00:00').getDay();

/** Weekend uses the home-meal list; pre-gym style meals show on training days only. */
export function mealsFor(n: Nutrition, date: string, training: boolean): Meal[] {
  const list = [0, 6].includes(dow(date)) ? n.weekend : n.weekday;
  return (list ?? []).filter((m) => training || !m.trainingOnly);
}

export const tiffinDish = (n: Nutrition, date: string, m: Meal) => (m.tiffin ? n.tiffinMenu?.[date]?.[m.tiffin] : undefined);

/** Planned and eaten kcal + protein for the ticked meals. */
export function totals(meals: Meal[], ticked: string[]) {
  const sum = (ms: Meal[]) => ms.reduce((a, m) => ({ kcal: a.kcal + (m.kcal ?? 0), protein: a.protein + (m.protein ?? 0) }), { kcal: 0, protein: 0 });
  return { planned: sum(meals), eaten: sum(meals.filter((m) => ticked.includes(m.id))) };
}

export const toggled = (list: string[], id: string) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);

/** Water in litres, 250 ml steps, never below 0, no float drift. */
export const addWater = (l: number, delta: number) => Math.max(0, Math.round((l + delta) * 100) / 100);

/** Change vs the first check-in; null if either side is missing. */
export function change(first: string | undefined, cur: string | undefined): number | null {
  const a = parseFloat(first ?? ''), b = parseFloat(cur ?? '');
  return Number.isFinite(a) && Number.isFinite(b) ? Math.round((b - a) * 100) / 100 : null;
}
