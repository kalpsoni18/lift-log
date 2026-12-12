import { Pressable, ScrollView, View } from 'react-native';
import { addWater, mealsFor, tiffinDish, toggled, totals } from '../food';
import { Plan } from '../plan';
import { live, Rec, upsertRecord } from '../records';
import { Text, useTheme } from '../theme';

type Props = { plan: Plan; recs: Rec[]; setRecs: (f: (c: Rec[]) => Rec[]) => void; today: string };
type FoodData = { meals: string[]; supps: string[]; water: number };
const EMPTY: FoodData = { meals: [], supps: [], water: 0 };

export default function Food({ plan, recs, setRecs, today }: Props) {
  const { st, c } = useTheme();
  const n = plan.nutrition;
  if (!n) {
    return (
      <ScrollView contentContainerStyle={st.pad}><View style={st.card}>
        <Text style={st.h}>No nutrition plan yet</Text>
        <Text style={st.sub}>Meals show up here once the plan from your trainer includes nutrition. Sign in and sync.</Text>
      </View></ScrollView>
    );
  }
  const id = 'f' + today;
  const dataOf = (all: Rec[]): FoodData => ({ ...EMPTY, ...(live(all, 'food').find((r) => r.id === id)?.data ?? {}) });
  const cur = dataOf(recs);
  const update = (fn: (d: FoodData) => Partial<FoodData>) =>
    setRecs((all) => upsertRecord(all, id, 'food', today, { ...dataOf(all), ...fn(dataOf(all)) }));

  const training = plan.days.some((d) => d.weekday === new Date(today + 'T12:00:00').getDay());
  const meals = mealsFor(n, today, training);
  const t = totals(meals, cur.meals);
  const target = n.waterTarget ?? 3;

  return (
    <ScrollView contentContainerStyle={st.pad}>
      <View style={st.card}>
        <Text style={st.h}>Today</Text>
        <Text style={{ fontSize: 22, fontWeight: '700' }}>{t.eaten.protein} <Text style={st.sub}>/ {t.planned.protein} g protein</Text></Text>
        <Text style={st.sub}>{t.eaten.kcal} / {t.planned.kcal} kcal</Text>
        <View style={{ height: 8, borderRadius: 4, backgroundColor: c.soft }}>
          <View style={{ height: 8, borderRadius: 4, width: `${Math.min(100, t.planned.protein ? (t.eaten.protein / t.planned.protein) * 100 : 0)}%`, backgroundColor: c.good }} />
        </View>
      </View>

      {meals.map((m) => {
        const on = cur.meals.includes(m.id);
        const dish = tiffinDish(n, today, m);
        return (
          <Pressable key={m.id} style={[st.card, st.row, { alignItems: 'flex-start' }]} onPress={() => update((d) => ({ meals: toggled(d.meals, m.id) }))}
            accessibilityRole="checkbox" accessibilityState={{ checked: on }}>
            <View style={[st.done, on && st.doneOn]}><Text style={{ color: on ? '#fff' : c.sub, fontSize: 18 }}>✓</Text></View>
            <View style={{ flex: 1 }}>
              <Text style={st.h}>{m.name ?? m.tiffin ?? m.id}{m.time ? ' · ' + m.time : ''}</Text>
              {!!dish && <Text>{dish}</Text>}
              {!!m.items && <Text style={st.sub}>{m.items}</Text>}
              {(m.kcal || m.protein) ? <Text style={st.sub}>{m.kcal ?? 0} kcal · {m.protein ?? 0} g protein</Text> : null}
            </View>
          </Pressable>
        );
      })}

      {!!n.supplements?.length && (
        <View style={st.card}>
          <Text style={st.h}>Supplements</Text>
          {n.supplements.map((s) => {
            const on = cur.supps.includes(s.id);
            return (
              <Pressable key={s.id} style={st.row} onPress={() => update((d) => ({ supps: toggled(d.supps, s.id) }))} accessibilityRole="checkbox" accessibilityState={{ checked: on }}>
                <View style={[st.done, on && st.doneOn]}><Text style={{ color: on ? '#fff' : c.sub, fontSize: 18 }}>✓</Text></View>
                <Text style={{ flex: 1 }}>{s.name}{s.dose ? ' ' + s.dose : ''}{s.when ? ' · ' + s.when : ''}</Text>
              </Pressable>
            );
          })}
        </View>
      )}

      <View style={st.card}>
        <Text style={st.h}>Water</Text>
        <Text style={{ fontSize: 22, fontWeight: '700' }}>{cur.water} <Text style={st.sub}>/ {target} L</Text></Text>
        <View style={{ height: 8, borderRadius: 4, backgroundColor: c.soft }}>
          <View style={{ height: 8, borderRadius: 4, width: `${Math.min(100, (cur.water / target) * 100)}%`, backgroundColor: c.plate }} />
        </View>
        <View style={st.row}>
          <Pressable style={[st.finish, { flex: 1 }]} onPress={() => update((d) => ({ water: addWater(d.water, 0.25) }))}><Text style={st.btnT}>+ 250 ml</Text></Pressable>
          <Pressable style={[st.tab, { width: 70 }]} onPress={() => update((d) => ({ water: addWater(d.water, -0.25) }))}><Text style={st.tabT}>− 250</Text></Pressable>
        </View>
      </View>
    </ScrollView>
  );
}
