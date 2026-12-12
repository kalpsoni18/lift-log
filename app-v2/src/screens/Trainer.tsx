import { useEffect, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { validatePlan } from '../../functions/liftlog-trainer/validate';
import { trainerApi } from '../api';
import { Plan, SEED_PLAN } from '../plan';
import { prsFor, Rec } from '../records';
import { supa } from '../supa';
import { Text, TextInput, useTheme } from '../theme';
import Insights from './Insights';

type Athlete = { id: string; name: string };
const daysAgo = (today: string, n: number) => new Date(new Date(today + 'T12:00:00').getTime() - n * 864e5).toISOString().slice(0, 10);

/** Trainer tools: athlete list, an athlete's week and insights, and sending a new plan. Read-only on logs. */
export default function Trainer({ today, onBack }: { today: string; onBack: () => void }) {
  const { st, c } = useTheme();
  const [athletes, setAthletes] = useState<Athlete[] | null>(null);
  const [sel, setSel] = useState<Athlete | null>(null);
  const [view, setView] = useState<'week' | 'plan'>('week');
  const [recs, setRecs] = useState<Rec[]>([]);
  const [plan, setPlan] = useState<Plan>(SEED_PLAN);
  const [planText, setPlanText] = useState('');
  const [note, setNote] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const loadAthletes = () => trainerApi({ action: 'mylinks' }).then((r) => setAthletes(r.athletes)).catch((e) => { setAthletes([]); setMsg(e.message); });
  useEffect(() => { loadAthletes(); }, []);

  const open = async (a: Athlete) => {
    setSel(a); setView('week'); setMsg(''); setRecs([]); setBusy(true);
    try {
      const [p, rows] = await Promise.all([
        trainerApi({ action: 'plan', athleteId: a.id }),
        supa.from('liftlog_records').select('id,kind,date,data,deleted,client_updated_at').eq('user_id', a.id).gte('date', daysAgo(today, 60)).limit(2000),
      ]);
      if (rows.error) throw rows.error;
      setRecs((rows.data ?? []).map((r: any) => ({ ...r, dirty: false })));
      setPlan(p.plan ? { ...p.plan, version: p.version } : SEED_PLAN);
      setPlanText(JSON.stringify(p.plan ?? SEED_PLAN, null, 2));
      setNote('');
    } catch (e: any) { setMsg(e.message); }
    setBusy(false);
  };

  const send = async () => {
    if (!sel) return;
    let parsed: any;
    try { parsed = JSON.parse(planText); } catch { return setMsg('That is not valid JSON'); }
    const bad = validatePlan(parsed);
    if (bad) return setMsg(bad);
    setBusy(true); setMsg('');
    try {
      const r = await trainerApi({ action: 'push', athleteId: sel.id, plan: parsed, note });
      setMsg(`Sent as plan version ${r.version}. ${sel.name} gets it on their next sync.`);
    } catch (e: any) { setMsg(e.message); }
    setBusy(false);
  };

  const sessions = recs.filter((r) => r.kind === 'session' && !r.deleted).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 7);
  const header = (
    <View style={[st.row, { paddingHorizontal: 14, paddingTop: 6, justifyContent: 'space-between' }]}>
      <Pressable style={st.btnS} onPress={sel ? () => setSel(null) : onBack}><Text style={st.link}>‹ {sel ? 'Athletes' : 'Back'}</Text></Pressable>
      <Text style={st.title}>{sel ? sel.name : 'Trainer'}</Text>
    </View>
  );

  if (!sel) {
    return (
      <SafeAreaView style={st.root} edges={['top']}>
        {header}
        <ScrollView contentContainerStyle={st.pad}>
          {athletes === null && <Text style={st.sub}>Loading…</Text>}
          {athletes?.map((a) => (
            <Pressable key={a.id} style={st.card} onPress={() => open(a)}><Text style={st.h}>{a.name}</Text><Text style={st.sub}>View week, insights and plan</Text></Pressable>
          ))}
          {athletes?.length === 0 && <View style={st.card}><Text style={st.h}>No athletes yet</Text><Text style={st.sub}>Share your invite code (More tab). Athletes enter it under "Link a trainer".</Text></View>}
          {!!msg && <Text style={{ color: c.warn }}>{msg}</Text>}
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={st.root} edges={['top']}>
      {header}
      <View style={[st.row, { paddingHorizontal: 14 }]}>
        {(['week', 'plan'] as const).map((v) => (
          <Pressable key={v} style={[st.tab, view === v && st.tabOn]} onPress={() => setView(v)}>
            <Text style={[st.tabT, view === v && { color: c.plateInk }]}>{v === 'week' ? 'Week' : 'Send plan'}</Text>
          </Pressable>
        ))}
      </View>
      {!!msg && <Text style={{ color: /^Sent/.test(msg) ? c.good : c.warn, paddingHorizontal: 14, paddingTop: 6 }}>{msg}</Text>}
      {busy && <Text style={[st.sub, { paddingHorizontal: 14 }]}>Working…</Text>}
      {view === 'week' ? (
        <Insights plan={plan} recs={recs} today={today} readOnly extra={
          <View style={st.card}>
            <Text style={st.h}>Recent sessions</Text>
            {!sessions.length && <Text style={st.sub}>No sessions in the last 60 days.</Text>}
            {sessions.map((r) => (
              <View key={r.id}>
                <Text>{r.date} · {r.data.dayName}</Text>
                {prsFor(recs, r).map((p) => <Text key={p.name} style={{ color: c.gold }}>🏆 PR {p.name} {p.w} lb</Text>)}
              </View>
            ))}
          </View>
        } />
      ) : (
        <ScrollView contentContainerStyle={st.pad} keyboardShouldPersistTaps="handled">
          <View style={st.card}>
            <Text style={st.h}>Plan for {sel.name}</Text>
            <Text style={st.sub}>Current plan is below (version {plan.version}). Edit the JSON, add a note, send. Keep exercise names identical so history carries over.</Text>
            <TextInput style={[st.in, st.inL, { minHeight: 260, textAlignVertical: 'top', fontSize: 12, paddingTop: 10 }]} multiline autoCapitalize="none" autoCorrect={false}
              value={planText} onChangeText={setPlanText} />
            <TextInput style={[st.in, st.inL]} placeholder="Note shown to the athlete (what changed)" value={note} onChangeText={setNote} maxLength={200} />
            <Pressable style={[st.finish, busy && { opacity: 0.6 }]} disabled={busy} onPress={send}><Text style={st.btnT}>Send new plan</Text></Pressable>
          </View>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}
