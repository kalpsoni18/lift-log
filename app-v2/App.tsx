import { useEffect, useRef, useState } from 'react';
import { Alert, Platform, Pressable, SafeAreaView, ScrollView, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Linking from 'expo-linking';
import { Plan, pickPlan, SEED_PLAN } from './src/plan';
import { supa } from './src/supa';
import { EPOCH, pullPlan, pullRecords, pushDirty } from './src/sync';
import { currentGate, enroll, removeFactor, verifiedFactorId, verify } from './src/mfa';
import { handleAuthUrl, linkProvider, Provider, sendMagicLink, sendPasswordReset, setNewPassword, signInWithCompanySSO, signInWithProvider, signOutEverywhere, unlinkProvider } from './src/auth';
import { Gate, shouldWipe } from './src/rules';
import { recommend, restFor, SetRow } from './src/recommend';
import { ExLog, finishSession, lastSets, markClean, mergePulled, Rec, Session, shareText } from './src/records';

const BLUE = '#1f5fbf';
const iso = (d = new Date()) => new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);

/** Persisted state. `loaded` is true once the stored value for the current key has been read; nothing is written before that. */
function useStored<T>(key: string, init: T) {
  const [v, setV] = useState<T>(init);
  const [loadedKey, setLoadedKey] = useState('');
  useEffect(() => {
    let live = true;
    AsyncStorage.getItem(key).then((s) => { if (!live) return; setV(s ? JSON.parse(s) : init); setLoadedKey(key); });
    return () => { live = false; };
  }, [key]);
  useEffect(() => { if (loadedKey === key) AsyncStorage.setItem(key, JSON.stringify(v)); }, [key, v, loadedKey]);
  return [v, setV, loadedKey === key] as const;
}

const confirmDialog = (title: string, msg: string, ok: () => void) =>
  Platform.OS === 'web'
    ? window.confirm(title + '\n' + msg) && ok()
    : Alert.alert(title, msg, [{ text: 'Cancel', style: 'cancel' }, { text: 'Finish', onPress: ok }]);

export default function App() {
  const [, tick] = useState(0);
  useEffect(() => { const t = setInterval(() => tick((n) => n + 1), 60000); return () => clearInterval(t); }, []); // keeps "today" fresh past midnight
  const today = iso();
  const [plan, setPlan, planLoaded] = useStored<Plan>('plan', SEED_PLAN);
  const todayDay = plan.days.find((d) => d.weekday === new Date().getDay());
  const [dayKey, setDayKey] = useState(todayDay?.key ?? plan.days[0].key);
  const day = plan.days.find((d) => d.key === dayKey) ?? plan.days[0];
  const [recs, setRecs, recsLoaded] = useStored<Rec[]>('records', []);
  const [draft, setDraft] = useStored<Record<string, SetRow[][]>>('draft:' + today, {});
  const [rest, setRest] = useState(0);
  const [tab, setTab] = useState<'log' | 'history' | 'more'>('log');
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [msg, setMsg] = useState('');
  const recsRef = useRef(recs);
  recsRef.current = recs;
  const ready = recsLoaded && planLoaded;

  // Pull first, merge (last write wins), then push what is still newer here. State updates are functional so edits made mid-sync survive.
  const busy = useRef(false);
  const doSync = async () => {
    if (busy.current || !ready) return;
    busy.current = true;
    try {
      const { data: { session } } = await supa.auth.getSession();
      if (!session) return;
      const uid = session.user.id;
      const lk = 'lastPull:' + uid;
      const { rows, newest } = await pullRecords(supa, (await AsyncStorage.getItem(lk)) ?? EPOCH);
      setRecs((cur) => mergePulled(cur, rows));
      const merged = mergePulled(recsRef.current, rows);
      const sent = await pushDirty(supa, uid, merged.filter((r) => r.dirty));
      setRecs((cur) => markClean(cur, sent));
      await AsyncStorage.setItem(lk, newest);
      const remote = await pullPlan(supa);
      if (remote) setPlan((cur) => pickPlan(cur, remote));
      setMsg('Synced ' + new Date().toLocaleTimeString());
    } catch (e: any) { setMsg('Sync failed: ' + e.message); }
    finally { busy.current = false; }
  };
  useEffect(() => { doSync(); }, [ready]);
  useEffect(() => { if (!ready || !recs.some((r) => r.dirty)) return; const t = setTimeout(doSync, 1500); return () => clearTimeout(t); }, [recs, ready]);

  // A different account signing in must not inherit (or upload) the previous account's data.
  const wipeLocal = async () => {
    setRecs([]); setPlan(SEED_PLAN); setDraft({});
    const keys = (await AsyncStorage.getAllKeys()).filter((k) => /^(lastPull|mfa|draft):/.test(k));
    await AsyncStorage.multiRemove(keys);
  };
  const signOut = async () => { await doSync(); await supa.auth.signOut(); await wipeLocal(); await AsyncStorage.removeItem('uid'); setMsg('Signed out'); };
  const [delText, setDelText] = useState('');
  const deleteAccount = () => run(async () => {
    if (delText !== 'DELETE') throw new Error('Type DELETE to confirm');
    const { data, error } = await supa.functions.invoke('liftlog-delete-account', { body: { confirm: 'DELETE' } });
    if (error) throw error;
    await supa.auth.signOut({ scope: 'local' }).catch(() => {});
    await wipeLocal(); await AsyncStorage.removeItem('uid'); setDelText('');
    setMsg(data.deletedAccount ? 'Account deleted' : 'Lift Log data deleted. ' + data.reason);
  });
  const signOutAll = async () => { await signOutEverywhere(); await wipeLocal(); await AsyncStorage.removeItem('uid'); };

  const signIn = () => run(async () => {
    const { error } = await supa.auth.signInWithPassword({ email, password: pw });
    if (error) throw error;
  });
  const [gate, setGate] = useState<Gate>('checking');
  const [pending, setPending] = useState<{ factorId: string; secret: string; uri: string } | null>(null);
  const [code, setCode] = useState('');
  const refreshGate = () => currentGate().then(setGate).catch(() => setGate('error'));
  const startEnroll = () => run(async () => setPending(await enroll()));
  const confirmCode = () => run(async () => {
    const id = pending?.factorId ?? (await verifiedFactorId());
    if (!id) return;
    await verify(id, code);
    setPending(null); setCode(''); await refreshGate();
  });
  const dropMfa = () => run(async () => { const id = await verifiedFactorId(); if (id) await removeFactor(id); await refreshGate(); });
  const [recovery, setRecovery] = useState(false);
  const [newPw, setNewPw] = useState('');
  const forgot = () => run(async () => { await sendPasswordReset(email); setMsg('If that email has an account, a reset link is on its way'); });
  const savePw = () => run(async () => { await setNewPassword(newPw); setNewPw(''); setRecovery(false); setMsg('Password updated'); });
  const [ids, setIds] = useState<string[]>([]);
  const [showEmail, setShowEmail] = useState(false);
  const loadIds = () => supa.auth.getUserIdentities().then((r) => setIds(r.data?.identities.map((i) => i.provider) ?? [])).catch(() => {});
  useEffect(() => {
    loadIds(); refreshGate();
    Linking.getInitialURL().then(handleAuthUrl).catch((e) => setMsg(e.message));
    const link = Linking.addEventListener('url', (e) => handleAuthUrl(e.url).catch((x) => setMsg(x.message)));
    const { data } = supa.auth.onAuthStateChange(async (ev, session) => {
      if (ev === 'PASSWORD_RECOVERY') setRecovery(true);
      if (ev === 'SIGNED_IN' && session) {
        const prev = await AsyncStorage.getItem('uid');
        if (shouldWipe(prev, session.user.id)) await wipeLocal();
        await AsyncStorage.setItem('uid', session.user.id);
      }
      loadIds(); refreshGate();
    });
    return () => { data.subscription.unsubscribe(); link.remove(); };
  }, []);
  const run = (f: () => Promise<unknown>) => f().then(() => { loadIds(); doSync(); }).catch((e) => setMsg(e.message));
  const magic = () => run(async () => { await sendMagicLink(email); setMsg('Check your email for the link'); });

  useEffect(() => { if (rest <= 0) return; const t = setTimeout(() => setRest(rest - 1), 1000); return () => clearTimeout(t); }, [rest]);

  const rows = (ei: number): SetRow[] =>
    draft[dayKey]?.[ei] ?? Array.from({ length: day.exercises[ei].sets }, () => ({ w: '', r: '' }));
  const setRows = (ei: number, r: SetRow[]) =>
    setDraft({ ...draft, [dayKey]: day.exercises.map((_, i) => (i === ei ? r : rows(i))) });

  const session = (): Session => ({
    kind: 'session', date: today, day: dayKey, dayName: day.name, ts: Date.now(),
    ex: day.exercises.map((x, i): ExLog => ({ name: x.name, sets: rows(i) })),
  });

  const finish = () => {
    const s = session();
    const empty = s.ex.filter((x) => !x.sets.some((t) => t.w && t.r)).map((x) => x.name);
    confirmDialog('Finish workout?', empty.length ? 'Unfinished:\n' + empty.join('\n') : 'All exercises logged.', () => {
      setRecs((cur) => finishSession(cur, s));
      setDraft({ ...draft, [dayKey]: [] });
    });
  };

  if (recovery) {
    return (
      <SafeAreaView style={st.root}><View style={st.pad}><View style={st.card}>
        <Text style={st.h}>Set a new password</Text>
        <TextInput style={st.in} secureTextEntry placeholder="new password (10+ characters)" value={newPw} onChangeText={setNewPw} />
        <Pressable style={st.finish} onPress={savePw}><Text style={{ color: '#fff' }}>SAVE PASSWORD</Text></Pressable>
        <Text>{msg}</Text>
      </View></View></SafeAreaView>
    );
  }
  if (gate === 'checking') return <SafeAreaView style={st.root}><Text style={st.pad}>Loading…</Text></SafeAreaView>;
  if (gate === 'error') {
    return (
      <SafeAreaView style={st.root}><View style={st.pad}><View style={st.card}>
        <Text style={st.h}>Can't verify your account</Text>
        <Text>Connect to the internet and try again.</Text>
        <Pressable style={st.finish} onPress={refreshGate}><Text style={{ color: '#fff' }}>RETRY</Text></Pressable>
        <Pressable style={st.btnS} onPress={() => supa.auth.signOut()}><Text style={{ color: BLUE }}>Sign out</Text></Pressable>
      </View></View></SafeAreaView>
    );
  }
  if (gate !== 'ok') {
    return (
      <SafeAreaView style={st.root}><View style={st.pad}><View style={st.card}>
        <Text style={st.h}>{gate === 'enroll' ? 'Set up two-step verification' : 'Enter your 6-digit code'}</Text>
        {gate === 'enroll' && !pending && <Pressable style={st.finish} onPress={startEnroll}><Text style={{ color: '#fff' }}>START</Text></Pressable>}
        {gate === 'enroll' && pending && <>
          <Text selectable>Add this key to your authenticator app:{'\n'}{pending.secret}</Text>
          <Pressable style={st.btnS} onPress={() => Linking.openURL(pending.uri)}><Text style={{ color: BLUE }}>Open authenticator app</Text></Pressable>
        </>}
        {(gate === 'challenge' || pending) && <>
          <TextInput style={st.in} keyboardType="number-pad" maxLength={6} placeholder="123456" value={code} onChangeText={setCode} />
          <Pressable style={st.finish} onPress={confirmCode}><Text style={{ color: '#fff' }}>VERIFY</Text></Pressable>
        </>}
        <Pressable style={st.btnS} onPress={() => supa.auth.signOut()}><Text style={{ color: BLUE }}>Sign out</Text></Pressable>
        <Text>{msg}</Text>
      </View></View></SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={st.root}>
      <View style={st.tabs}>
        {(['log', 'history', 'more'] as const).map((t) => (
          <Pressable key={t} style={st.tab} onPress={() => setTab(t)}><Text style={[st.tabT, tab === t && { color: BLUE }]}>{t.toUpperCase()}</Text></Pressable>
        ))}
      </View>
      {tab === 'more' ? (
        <ScrollView contentContainerStyle={st.pad}>
          <View style={st.card}>
            <Text style={st.h}>Account</Text>
            {(['google', 'apple', 'azure'] as Provider[]).map((p) => (
              <Pressable key={p} style={st.finish} onPress={() => run(() => signInWithProvider(p))}>
                <Text style={{ color: '#fff' }}>Continue with {p === 'azure' ? 'Microsoft' : p[0].toUpperCase() + p.slice(1)}</Text>
              </Pressable>
            ))}
            <Pressable style={st.btnS} onPress={() => setShowEmail(!showEmail)}><Text style={{ color: BLUE }}>Continue with email</Text></Pressable>
            {showEmail && <>
              <TextInput style={st.in} autoCapitalize="none" keyboardType="email-address" placeholder="email" value={email} onChangeText={setEmail} />
              <TextInput style={st.in} secureTextEntry placeholder="password" value={pw} onChangeText={setPw} />
              <Pressable style={st.finish} onPress={signIn}><Text style={{ color: '#fff' }}>SIGN IN</Text></Pressable>
              <Pressable style={st.btnS} onPress={forgot}><Text style={{ color: BLUE }}>Forgot password?</Text></Pressable>
              <Pressable style={st.btnS} onPress={magic}><Text style={{ color: BLUE }}>Email me a magic link</Text></Pressable>
            </>}
            <Pressable style={st.btnS} onPress={() => run(() => signInWithCompanySSO(email))}><Text style={{ color: BLUE }}>Use company SSO (enter work email above)</Text></Pressable>
            <Pressable style={st.btnS} onPress={doSync}><Text style={{ color: BLUE }}>Sync now</Text></Pressable>
            <Pressable style={st.btnS} onPress={signOut}><Text style={{ color: BLUE }}>Sign out</Text></Pressable>
            <Pressable style={st.btnS} onPress={() => run(signOutAll)}><Text style={{ color: BLUE }}>Sign out everywhere</Text></Pressable>
            <Text>{msg}</Text>
          </View>
          {!!ids.length && (
            <View style={st.card}>
              <Text style={st.h}>Delete account</Text>
              <Text style={st.sub}>Permanently deletes your Lift Log workouts, plan and profile. Type DELETE to confirm.</Text>
              <TextInput style={st.in} autoCapitalize="characters" placeholder="DELETE" value={delText} onChangeText={setDelText} />
              <Pressable style={[st.finish, { backgroundColor: '#b3261e' }]} onPress={deleteAccount}><Text style={{ color: '#fff' }}>DELETE MY DATA</Text></Pressable>
            </View>
          )}
          {!!ids.length && (
            <View style={st.card}>
              <Text style={st.h}>Security</Text>
              {pending ? <>
                <Text selectable>Key: {pending.secret}</Text>
                <Pressable style={st.btnS} onPress={() => Linking.openURL(pending.uri)}><Text style={{ color: BLUE }}>Open authenticator app</Text></Pressable>
                <TextInput style={st.in} keyboardType="number-pad" maxLength={6} placeholder="6-digit code" value={code} onChangeText={setCode} />
                <Pressable style={st.finish} onPress={confirmCode}><Text style={{ color: '#fff' }}>VERIFY</Text></Pressable>
              </> : <>
                <Pressable style={st.btnS} onPress={startEnroll}><Text style={{ color: BLUE }}>Enable authenticator app (TOTP)</Text></Pressable>
                <Pressable style={st.btnS} onPress={dropMfa}><Text style={{ color: BLUE }}>Remove two-step verification</Text></Pressable>
              </>}
            </View>
          )}
          {!!ids.length && (
            <View style={st.card}>
              <Text style={st.h}>Linked accounts</Text>
              {(['email', 'google', 'apple', 'azure'] as const).map((p) => (
                <View key={p} style={st.row}>
                  <Text style={{ flex: 1 }}>{p === 'azure' ? 'Microsoft' : p}</Text>
                  {ids.includes(p)
                    ? <Pressable onPress={() => run(() => unlinkProvider(p))}><Text style={{ color: BLUE }}>Unlink</Text></Pressable>
                    : p !== 'email' && <Pressable onPress={() => run(() => linkProvider(p))}><Text style={{ color: BLUE }}>Link</Text></Pressable>}
                </View>
              ))}
            </View>
          )}
        </ScrollView>
      ) : tab === 'history' ? (
        <ScrollView contentContainerStyle={st.pad}>
          {[...recs].filter((r) => r.kind === 'session' && !r.deleted).sort((a, b) => b.date.localeCompare(a.date)).map((r) => (
            <View key={r.id} style={st.card}>
              <Text style={st.h}>{r.data.dayName} · {r.date}</Text>
              <Text>{r.data.ex.reduce((n: number, x: ExLog) => n + x.sets.reduce((v, s) => v + +s.w * +s.r, 0), 0)} lb volume</Text>
              <Pressable style={st.btnS} onPress={() => Share.share({ message: shareText(r.data) })}><Text style={{ color: BLUE }}>Send to trainer</Text></Pressable>
            </View>
          ))}
          {!recs.length && <Text>No sessions yet.</Text>}
        </ScrollView>
      ) : (
        <ScrollView contentContainerStyle={st.pad} keyboardShouldPersistTaps="handled">
          {!todayDay && <Text style={st.card}>Rest day. Pick a day below to train anyway.</Text>}
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {plan.days.map((d) => (
              <Pressable key={d.key} onPress={() => setDayKey(d.key)} style={[st.chip, d.key === dayKey && { backgroundColor: BLUE }]}>
                <Text style={{ color: d.key === dayKey ? '#fff' : '#222' }}>{d.name}</Text>
              </Pressable>
            ))}
          </ScrollView>
          {day.exercises.map((x, ei) => {
            const last = lastSets(recs, x.name, today);
            const rec = recommend(x.target, last?.sets);
            return (
              <View key={x.name + ei} style={st.card}>
                <Text style={st.h}>{x.name}</Text>
                <Text style={st.sub}>Target {x.target}</Text>
                {last && <Text style={st.sub}>Last {last.date}: {last.sets.map((s) => `${s.w}×${s.r}`).join(', ')}</Text>}
                <Text style={[st.sub, { color: BLUE }]}>{rec.text}</Text>
                {rows(ei).map((s, si) => (
                  <View key={si} style={st.row}>
                    <TextInput style={st.in} keyboardType="decimal-pad" placeholder="lb" value={s.w}
                      onChangeText={(w) => setRows(ei, rows(ei).map((q, i) => (i === si ? { ...q, w } : q)))} />
                    <TextInput style={st.in} keyboardType="number-pad" placeholder="reps" value={s.r}
                      onChangeText={(r) => setRows(ei, rows(ei).map((q, i) => (i === si ? { ...q, r } : q)))} />
                    <Pressable accessibilityLabel={`Complete set ${si + 1}`} style={st.ok} onPress={() => {
                      if (!s.w && !s.r && rec.w) setRows(ei, rows(ei).map((q, i) => (i === si ? { w: String(rec.w), r: String(rec.reps) } : q)));
                      setRest(restFor(x.target));
                    }}><Text style={{ color: '#fff', fontSize: 20 }}>✓</Text></Pressable>
                  </View>
                ))}
                <Pressable style={st.btnS} onPress={() => setRows(ei, [...rows(ei), { w: '', r: '' }])}><Text style={{ color: BLUE }}>+ Set</Text></Pressable>
              </View>
            );
          })}
          <Pressable style={st.finish} onPress={finish}><Text style={{ color: '#fff', fontWeight: '700' }}>FINISH WORKOUT</Text></Pressable>
        </ScrollView>
      )}
      {rest > 0 && <Pressable style={st.timer} onPress={() => setRest(0)}><Text style={{ color: '#fff' }}>Rest {rest}s (tap to skip)</Text></Pressable>}
    </SafeAreaView>
  );
}

const st = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#f4f6fa' },
  pad: { padding: 12, gap: 10 },
  tabs: { flexDirection: 'row' },
  tab: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  tabT: { fontWeight: '700', letterSpacing: 1 },
  card: { backgroundColor: '#fff', borderRadius: 10, padding: 12, gap: 4 },
  h: { fontSize: 18, fontWeight: '700' },
  sub: { color: '#555' },
  row: { flexDirection: 'row', gap: 8, marginTop: 4 },
  in: { flex: 1, minHeight: 44, borderWidth: 1, borderColor: '#ccd', borderRadius: 8, paddingHorizontal: 10, fontSize: 18 },
  ok: { width: 44, minHeight: 44, borderRadius: 8, backgroundColor: BLUE, alignItems: 'center', justifyContent: 'center' },
  btnS: { minHeight: 44, justifyContent: 'center' },
  chip: { paddingHorizontal: 14, minHeight: 44, justifyContent: 'center', borderRadius: 22, backgroundColor: '#e3e8f2', marginRight: 8, marginBottom: 8 },
  finish: { backgroundColor: BLUE, minHeight: 52, borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginBottom: 40 },
  timer: { position: 'absolute', bottom: 20, alignSelf: 'center', backgroundColor: '#111', paddingHorizontal: 18, paddingVertical: 12, borderRadius: 24 },
});
