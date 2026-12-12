import { ScrollView, View } from 'react-native';
import { readiness, sessionsIn, sleepRecovery, strengthTrends } from '../insights';
import { Plan } from '../plan';
import { prCount, Rec, streak } from '../records';
import { Text, useTheme } from '../theme';

const pct = (n: number) => `${n > 0 ? '+' : ''}${Math.round(n)}%`;

/** Tiny bar sparkline, oldest on the left. */
function Spark({ values, color }: { values: number[]; color: string }) {
  const lo = Math.min(...values), hi = Math.max(...values);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 3, height: 28 }}>
      {values.slice(-12).map((v, i) => (
        <View key={i} style={{ width: 6, borderRadius: 2, backgroundColor: color, height: 6 + (hi === lo ? 10 : ((v - lo) / (hi - lo)) * 22) }} />
      ))}
    </View>
  );
}

export default function Insights({ plan, recs, today }: { plan: Plan; recs: Rec[]; today: string }) {
  const { st, c } = useTheme();
  const ready = readiness(recs);
  const trends = strengthTrends(recs);
  const movers = trends.filter((t) => t.pct > 0).slice(0, 3);
  const stalled = trends.filter((t) => t.stalled);
  const sleep = sleepRecovery(recs);
  const n14 = sessionsIn(recs, today, 14);
  const prs30 = prCount(recs, today, 30);
  const stk = streak(recs, plan.restDays ?? [0], today);
  const week = sessionsIn(recs, today, 7);
  const tone = (l?: string) => (l === 'push' ? c.good : l === 'back off' ? c.warn : c.gold);

  return (
    <ScrollView contentContainerStyle={st.pad}>
      {ready && (
        <View style={[st.card, { borderColor: tone(ready.level), borderWidth: 2 }]}>
          <Text style={st.h}>Readiness</Text>
          <Text style={{ fontSize: 28, fontWeight: '700', color: tone(ready.level) }}>{Math.round(ready.recovery)}%</Text>
          <Text>{ready.advice}</Text>
          <Text style={st.sub}>Latest WHOOP recovery, {ready.date}{ready.date < today ? ' (not today)' : ''}</Text>
        </View>
      )}

      <View style={st.card}>
        <Text style={st.h}>Consistency</Text>
        <Text>{n14} sessions in 14 days · {week} of {plan.weekTarget} this week</Text>
        <Text>🔥 {stk.current} day streak (best {stk.best}) · 🏆 {prs30} PRs in 30 days</Text>
        <Text style={st.sub}>Streak counts any workout or cardio; plan rest days don't break it.</Text>
      </View>

      <View style={st.card}>
        <Text style={st.h}>Strength trends</Text>
        {!trends.length && <Text style={st.sub}>Log an exercise in two or more sessions to see its trend.</Text>}
        {movers.map((t) => (
          <Text key={t.name}>{t.name} up {pct(t.pct)} <Text style={st.sub}>({Math.round(t.first)} to {Math.round(t.latest)} est. 1RM)</Text></Text>
        ))}
        {stalled.map((t) => (
          <Text key={t.name} style={{ color: c.warn }}>{t.name} stalled for 3 sessions ({pct(t.pct)} overall)</Text>
        ))}
        <Text style={st.sub}>Estimated 1RM = best set weight × (1 + reps ÷ 30), per session.</Text>
      </View>

      {trends.map((t) => (
        <View key={t.name} style={[st.card, st.row, { justifyContent: 'space-between' }]}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontWeight: '700' }}>{t.name}</Text>
            <Text style={st.sub}>{t.sessions} sessions · {Math.round(t.latest)} est. 1RM</Text>
          </View>
          <Spark values={t.values} color={t.pct >= 0 ? c.good : c.warn} />
          <Text style={{ width: 56, textAlign: 'right', color: t.pct >= 0 ? c.good : c.warn, fontWeight: '700' }}>{pct(t.pct)}</Text>
        </View>
      ))}

      <View style={st.card}>
        <Text style={st.h}>Sleep and recovery</Text>
        {sleep ? <>
          <Text style={{ fontSize: 18, fontWeight: '700', color: sleep.diff >= 0 ? c.good : c.warn }}>
            {sleep.diff >= 0 ? `You recover ${Math.round(sleep.diff)} points better after 7.5 h+` : `No gain from longer sleep yet (${Math.round(sleep.diff)} points)`}
          </Text>
          <Text>Under 6.5 h: {Math.round(sleep.shortAvg)}% recovery ({sleep.shortN} nights)</Text>
          <Text>7.5 h or more: {Math.round(sleep.longAvg)}% recovery ({sleep.longN} nights)</Text>
          <Text style={st.sub}>Each night's sleep against the recovery score it led to.</Text>
        </> : <Text style={st.sub}>Needs at least 3 nights under 6.5 h and 3 nights of 7.5 h or more with WHOOP recovery data.</Text>}
      </View>
    </ScrollView>
  );
}
