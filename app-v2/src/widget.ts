import { Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo-modules-core';
import type { Plan } from './plan';
import { Rec, streak } from './records';

const addDay = (d: string, n: number) => new Date(new Date(d + 'T12:00:00').getTime() + n * 864e5).toISOString().slice(0, 10);

/** Same JSON the v1 widget reads (www/index.html pushWidget). */
export function widgetPayload(recs: Rec[], plan: Plan, today: string) {
  const live = (k: string) => recs.filter((r) => r.kind === k && !r.deleted).sort((a, b) => b.date.localeCompare(a.date) || (b.data.ts ?? 0) - (a.data.ts ?? 0));
  const sessions = live('session');
  const cardio = live('cardio');
  const schedule: Record<string, string> = {};
  plan.days.forEach((d) => { if (d.weekday != null) schedule[d.weekday] = d.name; });
  const l = sessions[0];
  const vol = (r: Rec) => Math.round(r.data.ex.reduce((n: number, e: any) => n + e.sets.reduce((v: number, s: any) => v + (parseFloat(s.w) || 0) * (parseInt(s.r, 10) || 0), 0), 0));
  const mon = (() => { const d = new Date(today + 'T12:00:00'); return addDay(today, -((d.getDay() + 6) % 7)); })();
  const st = streak(recs, today);
  return {
    v: 1, updated: new Date().toISOString(), planName: plan.name ?? '', weekTarget: plan.weekTarget || plan.days.length, schedule,
    sessions: sessions.slice(0, 30).map((s) => ({ date: s.date, name: s.data.dayName })),
    last: l ? { name: l.data.dayName, date: l.date, volume: vol(l), exercises: l.data.ex.length } : null,
    cardioWeekMin: cardio.filter((c) => c.date >= mon && c.date <= today).reduce((n, c) => n + (parseInt(c.data.min, 10) || 0), 0),
    cardioDates: [...new Set(cardio.map((c) => c.date))].slice(0, 14),
    streak: st.current, bestStreak: st.best,
  };
}

const native = Platform.OS === 'ios' ? requireOptionalNativeModule<{ update: (json: string) => Promise<string[]>; morningReminder: (hour: number) => Promise<boolean> }>('WidgetBridge') : null;

/** Hands the summary to the home-screen widget. Resolves to the app groups written; no-op where there is no widget. */
export const pushWidget = (payload: object): Promise<string[]> => (native ? native.update(JSON.stringify(payload)) : Promise.resolve([]));

/** Daily local notification asking about a rest day. Asks iOS permission the first time; no-op off iOS. */
export const scheduleMorningReminder = (hour = 8): Promise<boolean> => (native ? native.morningReminder(hour) : Promise.resolve(false));
