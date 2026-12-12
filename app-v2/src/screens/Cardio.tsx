import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { live, removeRecord, Rec, upsertRecord } from '../records';
import { confirmDialog } from '../ui';
import { Text, TextInput, useTheme } from '../theme';

const TYPES = ['StairMaster', 'Treadmill', 'Run', 'Walk', 'Bike', 'Rower', 'Dance', 'Pickleball', 'Other'];
const FIELDS: [string, string][] = [['min', 'minutes'], ['km', 'km'], ['kcal', 'kcal'], ['hr', 'avg HR'], ['steps', 'steps'], ['level', 'level']];
const addDays = (d: string, n: number) => new Date(new Date(d + 'T12:00:00').getTime() + n * 864e5).toISOString().slice(0, 10);

type Props = { recs: Rec[]; setRecs: (f: (c: Rec[]) => Rec[]) => void; today: string };

export default function Cardio({ recs, setRecs, today }: Props) {
  const { st, c } = useTheme();
  const blank = { date: today, type: 'Treadmill', min: '', km: '', kcal: '', hr: '', steps: '', level: '', notes: '' };
  const [f, setF] = useState(blank);
  const [err, setErr] = useState('');
  const rows = live(recs, 'cardio').sort((a, b) => b.date.localeCompare(a.date) || b.client_updated_at - a.client_updated_at);
  const weekMin = rows.filter((r) => r.date > addDays(today, -7) && r.date <= today).reduce((n, r) => n + (parseFloat(r.data.min) || 0), 0);

  const save = () => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(f.date)) return setErr('Date must look like 2026-12-11');
    if (!(parseFloat(f.min) > 0)) return setErr('Enter minutes');
    setErr('');
    setRecs((cur) => upsertRecord(cur, 'c' + Date.now(), 'cardio', f.date, { ...f, source: '(manual)' }));
    setF({ ...blank, date: f.date, type: f.type });
  };

  return (
    <ScrollView contentContainerStyle={st.pad} keyboardShouldPersistTaps="handled">
      <View style={st.card}>
        <Text style={st.h}>Cardio this week</Text>
        <Text style={{ fontSize: 22, fontWeight: '700' }}>{weekMin} <Text style={st.sub}>/ 150 min</Text></Text>
        <View style={{ height: 8, borderRadius: 4, backgroundColor: c.soft }}>
          <View style={{ height: 8, borderRadius: 4, width: `${Math.min(100, (weekMin / 150) * 100)}%`, backgroundColor: c.good }} />
        </View>
      </View>

      <View style={st.card}>
        <Text style={st.h}>Log cardio</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {TYPES.map((t) => (
            <Pressable key={t} onPress={() => setF({ ...f, type: t })} style={[st.tab, { flexGrow: 0, paddingHorizontal: 12 }, f.type === t && st.tabOn]}>
              <Text style={[st.tabT, f.type === t && { color: c.plateInk }]}>{t}</Text>
            </Pressable>
          ))}
        </View>
        <TextInput style={[st.in, st.inL]} placeholder="date YYYY-MM-DD" value={f.date} onChangeText={(date) => setF({ ...f, date })} />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {FIELDS.map(([k, label]) => (
            <TextInput key={k} style={[st.in, { flexBasis: '30%' }]} keyboardType="decimal-pad" placeholder={label}
              value={(f as any)[k]} onChangeText={(v) => setF({ ...f, [k]: v })} />
          ))}
        </View>
        <TextInput style={[st.in, st.inL]} placeholder="notes" value={f.notes} onChangeText={(notes) => setF({ ...f, notes })} />
        {!!err && <Text style={{ color: c.warn }}>{err}</Text>}
        <Pressable style={st.finish} onPress={save}><Text style={st.btnT}>Save cardio</Text></Pressable>
      </View>

      {rows.slice(0, 30).map((r) => (
        <View key={r.id} style={st.card}>
          <Text style={st.h}>{r.data.type} · {r.date}</Text>
          <Text style={st.sub}>
            {[r.data.min && r.data.min + ' min', r.data.km && r.data.km + ' km', r.data.kcal && r.data.kcal + ' kcal', r.data.hr && r.data.hr + ' bpm', r.data.steps && r.data.steps + ' steps']
              .filter(Boolean).join(' · ')}{r.data.source ? '  (' + r.data.source + ')' : ''}
          </Text>
          {!!r.data.notes && <Text>{r.data.notes}</Text>}
          <Pressable style={st.btnS} onPress={() => confirmDialog('Delete this cardio entry?', '', () => setRecs((cur) => removeRecord(cur, r.id)), 'Delete')}>
            <Text style={{ color: c.warn }}>Delete</Text>
          </Pressable>
        </View>
      ))}
      {!rows.length && <Text style={st.sub}>No cardio logged yet.</Text>}
    </ScrollView>
  );
}
