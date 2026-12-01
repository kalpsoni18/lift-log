# Plan format

The live plan is one row per user in `public.liftlog_plans` (`plan` jsonb, `version` int, `note` text).
The app replaces its plan whenever the row's `version` is higher than the one it has.

```json
{
  "name": "Trainer 5-day split",
  "note": "What changed and why (shown in the app)",
  "days": [
    {
      "key": "LEGS",
      "name": "Legs",
      "weekday": 1,
      "exercises": [
        { "name": "Leg extension", "sets": 3, "target": "2–3 × 15–25", "note": "optional cue" }
      ]
    }
  ]
}
```

| Field | Meaning |
|---|---|
| `key` | Stable ID for the day (any text, no spaces) |
| `weekday` | 0 = Sunday … 6 = Saturday. The Log tab opens this day automatically. Leave it out for a floating day |
| `sets` | How many set rows to show |
| `target` | Text shown next to the exercise, e.g. `3 × 8–12` |
| Exercise `name` | Keep names identical across plans so history, "last time" numbers and PRs carry over |

## Updating from Claude (Supabase connector)

```sql
update public.liftlog_plans
set plan = '<plan json>'::jsonb,
    version = version + 1,
    note = 'Week 5: added lunges, dropped cable pullover'
where user_id = (select id from auth.users where email = '<login email>');
```

Reading the log:

```sql
select date, data->>'dayName' as workout, data->'ex' as exercises
from public.liftlog_records
where kind = 'session' and not deleted
order by date desc
limit 20;
```
