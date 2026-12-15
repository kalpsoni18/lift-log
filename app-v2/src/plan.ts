export type Ex = { name: string; sets: number; target: string };
export type Day = { key: string; name: string; weekday: number; exercises: Ex[] };
export type Meal = { id: string; time?: string; name?: string; items?: string; kcal?: number; protein?: number; tiffin?: 'am' | 'lunch' | 'dinner'; trainingOnly?: boolean };
export type Nutrition = {
  waterTarget?: number; weekday: Meal[]; weekend: Meal[];
  supplements?: { id: string; name: string; dose?: string; when?: string }[];
  tiffinMenu?: Record<string, Partial<Record<'am' | 'lunch' | 'dinner', string>>>;
};
export type Plan = {
  nutrition?: Nutrition; version: number; name: string; weekTarget: number; restDays: number[]; days: Day[] };

const e = (name: string, sets: number, target: string): Ex => ({ name, sets, target });

export const SEED_PLAN: Plan = {
  version: 0, name: 'Trainer 5-day split', weekTarget: 5, restDays: [0, 4],
  days: [
    { key: 'LEGS', name: 'Legs', weekday: 1, exercises: [
      e('Leg extension', 3, '2–3 × 15–25'), e('Hack squat / leg press', 4, '4 × 10–15'),
      e('Seated / lying hamstring curl', 3, '3 × 15–20'), e('Calf raise', 3, '3 × 15–20')] },
    { key: 'CHEST', name: 'Chest & Shoulders', weekday: 2, exercises: [
      e('Pec deck', 3, '2–3 × 12–15'), e('Incline DB press', 3, '3 × 10–12'),
      e('Machine chest press', 2, '2 × 12–15'), e('Rear-delt fly / reverse pec deck', 3, '3 × 15–20'),
      e('DB / machine lateral raise', 4, '3–4 × 15–20')] },
    { key: 'ARMS', name: 'Arms + Forearms', weekday: 3, exercises: [
      e('Triceps pushdown (bar/rope)', 2, '2 × 8–15'), e('EZ-bar curl', 2, '2 × 10–12'),
      e('Overhead cable triceps ext.', 2, '2 × 12–15'), e('Hammer curl', 2, '2 × 10–15'),
      e('Wrist curl', 2, '2 × 12–20'), e('Reverse wrist curl', 2, '2 × 12–20')] },
    { key: 'BACK', name: 'Back + Forearms', weekday: 5, exercises: [
      e('Lat pulldown', 4, '4 × 10–15'), e('Cable pullover', 2, '2 × 12–15'),
      e('T-bar row', 4, '4 × 8–12'), e('Machine row', 3, '3 × 15–20'),
      e('Wrist curl', 2, '2 × 12–20'), e('Reverse wrist curl', 2, '2 × 12–20')] },
    { key: 'SHARMS', name: 'Shoulders & Arms', weekday: 6, exercises: [
      e('Straight-bar front raise', 3, '2–3 × 12–15'), e('DB lateral raise', 4, '4 × 12–15'),
      e('Triceps pushdown', 3, '3 × 10–15'), e('Cable curl', 3, '3 × 10–15'),
      e('DB skull crusher', 2, '2 × 12–15'), e('Alternating DB curl', 2, '2 × 10/arm')] },
  ],
};

/** Plan update applies only when version is higher. */
export const pickPlan = (cur: Plan, incoming: Plan): Plan => (incoming.version > cur.version ? incoming : cur);

/** Trainer / custom session: a virtual day whose exercises the user picks or types. Key matches v1 ("PT"). */
export const PT_KEY = 'PT';
export const customEx = (name: string): Ex => ({ name: name.trim(), sets: 3, target: '3 × 8–12' });
/** Adds a custom exercise unless the name is empty or already there (case-insensitive). */
export const addCustom = (list: Ex[], name: string): Ex[] =>
  !name.trim() || list.some((x) => x.name.toLowerCase() === name.trim().toLowerCase()) ? list : [...list, customEx(name)];
