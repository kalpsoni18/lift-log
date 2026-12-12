import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { change } from '../food';
import { live, removeRecord, Rec, upsertRecord } from '../records';
import { confirmDialog } from '../ui';
import { Text, TextInput, useTheme } from '../theme';

type Props = { recs: Rec[]; setRecs: (f: (c: Rec[]) => Rec[]) => void; today: string };

export default function Body({ recs, setRecs, today }: Props) {
  const { st, c } = useTheme();
  const [f, setF] = useState({ date: today, weight: '', waist: '', arm: '' });
  const [err, setErr] = useState('');
  const rows = live(recs, 'body').sort((a, b) => a.date.localeCompare(b.date) || a.client_updated_at - b.client_updated_at);
  const first = rows[0]?.data;

  const save = () => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(f.date)) return setErr('Date must look like 2026-12-11');
    if (!f.weight && !f.waist && !f.arm) return setErr('Enter at least one measurement');
    setErr('');
    setRecs((cur) => upsertRecord(cur, 'b' + Date.now(), 'body', f.date, { weight: f.weight, waist: f.waist, arm: f.arm }));
    setF({ date: today, weight: '', waist: '', arm: '' });
  };

  // Waist down and arm up are good; weight has no good direction without knowing the goal.
  const delta = (k: 'weight' | 'waist' | 'arm', r: Rec) => {
    const d = change(first?.[k], r.data[k]);
    if (d === null || r === rows[0]) return null;
    const good = k === 'waist' ? d < 0 : k === 'arm' ? d > 0 : null;
    return <Text style={{ color: good === null || d === 0 ? c.sub : good ? c.good : c.warn }}>{d > 0 ? '+' : ''}{d}</Text>;
  };

  return (
    <ScrollView contentContainerStyle={st.pad} keyboardShouldPersistTaps="handled">
      <View style={st.card}>
        <Text style={st.h}>Body check-in</Text>
        <Text style={st.sub}>Weekly, Sundays works well. Weight kg, waist and arm in inches.</Text>
        <TextInput style={[st.in, st.inL]} placeholder="date YYYY-MM-DD" value={f.date} onChangeText={(date) => setF({ ...f, date })} />
        <View style={st.row}>
          {(['weight', 'waist', 'arm'] as const).map((k) => (
            <TextInput key={k} style={st.in} keyboardType="decimal-pad" placeholder={k === 'weight' ? 'kg' : k + ' in'}
              value={f[k]} onChangeText={(v) => setF({ ...f, [k]: v })} />
          ))}
        </View>
        {!!err && <Text style={{ color: c.warn }}>{err}</Text>}
        <Pressable style={st.finish} onPress={save}><Text style={st.btnT}>Save check-in</Text></Pressable>
      </View>

      <View style={st.card}>
        <View style={st.row}>
          {['Date', 'kg', 'waist', 'arm', ''].map((h, i) => <Text key={i} style={[st.sub, { flex: i === 0 ? 1.4 : 1, textAlign: i ? 'center' : 'left' }]}>{h}</Text>)}
        </View>
        {[...rows].reverse().map((r) => (
          <View key={r.id} style={[st.row, { borderTopWidth: 1, borderTopColor: c.border, paddingTop: 6 }]}>
            <Text style={{ flex: 1.4 }}>{r.date}</Text>
            {(['weight', 'waist', 'arm'] as const).map((k) => (
              <View key={k} style={{ flex: 1, alignItems: 'center' }}>
                <Text style={{ fontWeight: '700' }}>{r.data[k] || '–'}</Text>
                {delta(k, r)}
              </View>
            ))}
            <Pressable style={{ flex: 1, alignItems: 'center' }} onPress={() => confirmDialog('Delete this check-in?', r.date, () => setRecs((cur) => removeRecord(cur, r.id)), 'Delete')}>
              <Text style={{ color: c.warn }}>✕</Text>
            </Pressable>
          </View>
        ))}
        {!rows.length && <Text style={st.sub}>No check-ins yet.</Text>}
      </View>
    </ScrollView>
  );
}
