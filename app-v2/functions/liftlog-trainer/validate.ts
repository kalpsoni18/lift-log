// Pure and import-free: used by the edge function (Deno) and by the app. Returns an error message or null.
export function validatePlan(p: any): string | null {
  if (!p || typeof p !== 'object' || Array.isArray(p)) return 'Plan must be a JSON object';
  if (JSON.stringify(p).length > 100_000) return 'Plan is too big';
  if (!Array.isArray(p.days) || p.days.length < 1 || p.days.length > 14) return 'Plan needs 1 to 14 days';
  const keys = new Set<string>();
  for (const d of p.days) {
    if (!d || typeof d.key !== 'string' || !/^[A-Za-z0-9_-]{1,20}$/.test(d.key)) return 'Each day needs a key of letters or numbers';
    if (keys.has(d.key)) return `Duplicate day key ${d.key}`;
    keys.add(d.key);
    if (typeof d.name !== 'string' || !d.name.trim() || d.name.length > 60) return `Day ${d.key} needs a name`;
    if (d.weekday != null && !(Number.isInteger(d.weekday) && d.weekday >= 0 && d.weekday <= 6)) return `Day ${d.key}: weekday must be 0 to 6`;
    if (!Array.isArray(d.exercises) || d.exercises.length < 1 || d.exercises.length > 30) return `Day ${d.key} needs 1 to 30 exercises`;
    for (const e of d.exercises) {
      if (!e || typeof e.name !== 'string' || !e.name.trim() || e.name.length > 80) return `Day ${d.key}: an exercise has no name`;
      if (!Number.isInteger(e.sets) || e.sets < 1 || e.sets > 10) return `${e.name}: sets must be 1 to 10`;
      if (typeof e.target !== 'string' || e.target.length > 40) return `${e.name}: target must be text like "3 × 8–12"`;
    }
  }
  return null;
}
