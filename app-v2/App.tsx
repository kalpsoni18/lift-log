import { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Share, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Linking from 'expo-linking';
import { addCustom, Day, Ex, Plan, pickPlan, PT_KEY, SEED_PLAN } from './src/plan';
import { supa } from './src/supa';
import { EPOCH, pullPlan, pullRecords, pushDirty } from './src/sync';
import { currentGate, enroll, removeFactor, verifiedFactorId, verify } from './src/mfa';
import { handleAuthUrl, linkProvider, Provider, sendMagicLink, sendPasswordReset, setNewPassword, signInWithCompanySSO, signInWithProvider, signOutEverywhere, unlinkProvider } from './src/auth';
import { Gate, shouldAskRest, shouldWipe } from './src/rules';
import { recommend, restFor, SetRow } from './src/recommend';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { Barlow_500Medium, Barlow_700Bold } from '@expo-google-fonts/barlow';
import { BarlowCondensed_700Bold, BarlowCondensed_800ExtraBold } from '@expo-google-fonts/barlow-condensed';
import { confirmDialog } from './src/ui';
import { Text, TextInput, ThemeProvider, useTheme } from './src/theme';
import Food from './src/screens/Food';
import Cardio from './src/screens/Cardio';
import Body from './src/screens/Body';
import Insights from './src/screens/Insights';
import { pushWidget, scheduleMorningReminder, widgetPayload } from './src/widget';
import Trainer from './src/screens/Trainer';
import { callFn, trainerApi } from './src/api';
import { connectHealth, healthSupported, readWorkouts } from './src/health';
import { HKWorkout, parseShortcutWorkouts, planImport } from './src/healthMap';
import Welcome from './src/screens/Welcome';
import { OAUTH, SSO } from './src/config';
import { ExLog, finishSession, lastSets, markClean, mergePulled, prsFor, Rec, removeRecord, restDates, Session, shareText, stepDate, streak, upsertRecord } from './src/records';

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

SplashScreen.preventAutoHideAsync();
SplashScreen.setOptions({ fade: true, duration: 600 }); // native splash (barbell icon) fades out on iOS

export default function App() {
  const [loaded, err] = useFonts({ Barlow_500Medium, Barlow_700Bold, BarlowCondensed_700Bold, BarlowCondensed_800ExtraBold });
  const ready = loaded || !!err;
  useEffect(() => { if (ready) { const t = setTimeout(() => SplashScreen.hide(), 700); return () => clearTimeout(t); } }, [ready]); // short hold so the icon is seen
  if (!ready) return null;
  return <SafeAreaProvider><ThemeProvider><Main /></ThemeProvider></SafeAreaProvider>;
}

function Main() {
  const { st, c, pref, setPref, dark } = useTheme();
  const [, tick] = useState(0);
  useEffect(() => { const t = setInterval(() => tick((n) => n + 1), 60000); return () => clearInterval(t); }, []); // keeps "today" fresh past midnight
  const today = iso();
  const [plan, setPlan, planLoaded] = useStored<Plan>('plan', SEED_PLAN);
  const todayDay = plan.days.find((d) => d.weekday === new Date().getDay());
  const [dayKey, setDayKey] = useState(todayDay?.key ?? plan.days[0].key);
  const [pick, setPick] = useState<string | null>(null); // back-dated log date; null = today
  const logDate = pick && pick < today ? pick : today;
  const pickDate = (d: string) => {
    setPick(d >= today ? null : d);
    const wd = new Date(d + 'T12:00:00').getDay();
    const match = plan.days.find((x) => x.weekday === wd);
    if (dayKey !== PT_KEY && match) setDayKey(match.key);
  };
  const dateLabel = logDate === today ? 'Today' : logDate === stepDate(today, -1, today) ? 'Yesterday' : '';
  const [recs, setRecs, recsLoaded] = useStored<Rec[]>('records', []);
  const [draft, setDraft] = useStored<Record<string, SetRow[][]>>('draft:' + logDate, {});
  const [custom, setCustom] = useStored<Ex[]>('pt:' + logDate, []); // today's trainer / custom session exercises
  const [newEx, setNewEx] = useState('');
  const ptDay: Day = { key: PT_KEY, name: 'Trainer session', weekday: -1, exercises: custom };
  const day = dayKey === PT_KEY ? ptDay : plan.days.find((d) => d.key === dayKey) ?? plan.days[0];
  const [rest, setRest] = useState(0);
  const [tab, setTab] = useState<'log' | 'food' | 'cardio' | 'body' | 'insights' | 'history' | 'more' | 'trainer'>('log');
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [msg, setMsg] = useState('');
  const recsRef = useRef(recs);
  recsRef.current = recs;
  const planRef = useRef(plan);
  planRef.current = plan;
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
      if (remote) {
        const cur = planRef.current;
        if (remote.plan.version > cur.version) {
          setPlan(remote.plan);
          if (cur.version > 0 && remote.note) setBanner('New plan from your trainer: ' + remote.note);
        }
      }
      setMsg('Synced ' + new Date().toLocaleTimeString());
    } catch (e: any) { setMsg('Sync failed: ' + e.message); }
    finally { busy.current = false; }
  };
  useEffect(() => { doSync(); }, [ready]);
  useEffect(() => { if (!ready || !recs.some((r) => r.dirty)) return; const t = setTimeout(doSync, 1500); return () => clearTimeout(t); }, [recs, ready]);

  // A different account signing in must not inherit (or upload) the previous account's data.
  const wipeLocal = async () => {
    setRecs([]); setPlan(SEED_PLAN); setDraft({}); setCustom([]);
    const keys = (await AsyncStorage.getAllKeys()).filter((k) => /^(lastPull|mfa|draft|pt):/.test(k));
    await AsyncStorage.multiRemove(keys);
  };
  const signOut = async () => { await doSync(); await supa.auth.signOut(); await wipeLocal(); await AsyncStorage.removeItem('uid'); setMsg('Signed out'); };
  const [delText, setDelText] = useState('');
  const deleteAccount = () => run(async () => {
    if (delText !== 'DELETE') throw new Error('Type DELETE to confirm');
    const data = await callFn('liftlog-delete-account', { confirm: 'DELETE' });
    await supa.auth.signOut({ scope: 'local' }).catch(() => {});
    await wipeLocal(); await AsyncStorage.removeItem('uid'); setDelText('');
    setMsg(data.deletedAccount ? 'Account deleted' : 'Lift Log data deleted. ' + data.reason);
  });
  const signOutAll = async () => { await signOutEverywhere(); await wipeLocal(); await AsyncStorage.removeItem('uid'); };

  const signIn = async () => {
    if (!email.trim() || !pw) return setMsg('Enter your email and password');
    setSigning(true); setMsg('');
    const { error } = await supa.auth.signInWithPassword({ email: email.trim().toLowerCase(), password: pw });
    setSigning(false);
    if (error) return setMsg(error.message === 'Invalid login credentials' ? 'Wrong email or password' : error.message);
    setPw(''); setGuest(false); doSync();
  };
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [guest, setGuest, guestLoaded] = useStored<boolean>('guest', false);
  const [signing, setSigning] = useState(false);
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
    supa.auth.getSession().then(({ data }) => setSignedIn(!!data.session)).catch(() => setSignedIn(false));
    loadIds(); refreshGate(); loadProfile();
    const onUrl = (u: string | null) => (u?.includes('://health') ? Promise.resolve(handleHealthUrl(u)) : handleAuthUrl(u));
    Linking.getInitialURL().then(onUrl).catch((e) => setMsg(e.message));
    const link = Linking.addEventListener('url', (e) => onUrl(e.url).catch((x) => setMsg(x.message)));
    const { data } = supa.auth.onAuthStateChange(async (ev, session) => {
      if (ev === 'PASSWORD_RECOVERY') setRecovery(true);
      if (ev === 'SIGNED_IN' && session) {
        const prev = await AsyncStorage.getItem('uid');
        if (shouldWipe(prev, session.user.id)) await wipeLocal();
        await AsyncStorage.setItem('uid', session.user.id);
      }
      setSignedIn(!!session);
      loadIds(); refreshGate(); loadProfile();
    });
    return () => { data.subscription.unsubscribe(); link.remove(); };
  }, []);
  const run = (f: () => Promise<unknown>) => f().then(() => { loadIds(); doSync(); }).catch((e) => setMsg(e.message));
  const magic = () => run(async () => { await sendMagicLink(email); setMsg('Check your email for the link'); });

  useEffect(() => { if (rest <= 0) return; const t = setTimeout(() => setRest(rest - 1), 1000); return () => clearTimeout(t); }, [rest]);

  const streakNow = streak(recs, today);
  const [banner, setBanner] = useState('');
  const [health, setHealth, healthLoaded] = useStored<boolean>('health', false);
  const [healthMsg, setHealthMsg] = useState('');
  // Adds workouts as cardio. Strength workouts and duplicates of WHOOP/manual entries are skipped; re-importing adds nothing.
  const applyImport = (ws: HKWorkout[]) => {
    const p = planImport(recsRef.current, ws);
    if (p.add.length) setRecs((cur) => p.add.reduce((acc, a) => upsertRecord(acc, a.id, 'cardio', a.date, a.data), cur));
    return `Imported ${p.add.length} workout${p.add.length === 1 ? '' : 's'}. Skipped ${p.skippedDup} duplicates and ${p.skippedStrength} strength.`;
  };
  const importHealth = async (days: number) => applyImport(await readWorkouts(Date.now() - days * 864e5));
  // From a Shortcut: liftlog://health?data=<url-encoded JSON>, or JSON pasted into the card.
  const [shortcutText, setShortcutText] = useState('');
  const importShortcut = (raw: string) => {
    try { const m = applyImport(parseShortcutWorkouts(raw)); setHealthMsg(m); setBanner('Apple Health: ' + m); return true; }
    catch (e: any) { setHealthMsg(e.message); return false; }
  };
  const handleHealthUrl = (url: string) => {
    const q = url.split('?')[1] ?? '';
    const raw = q.split('&').map((p) => p.split('=')).find(([k]) => k === 'data')?.[1];
    if (!raw) return setHealthMsg('The link had no workout data');
    try { importShortcut(decodeURIComponent(raw.replace(/\+/g, ' '))); setTab('more'); } catch { setHealthMsg('The link data could not be read'); }
  };
  const connectAppleHealth = async () => {
    setHealthMsg('');
    try {
      await connectHealth();
      setHealth(true);
      setHealthMsg(await importHealth(90));
    } catch (e: any) {
      setHealthMsg(/entitlement|authorization|not available/i.test(e.message)
        ? 'Apple Health needs the app signed with a paid Apple Developer account. This install (AltStore, free Apple ID) cannot use it.'
        : e.message);
    }
  };
  useEffect(() => { if (ready && healthLoaded && health) importHealth(14).catch(() => {}); }, [ready, healthLoaded, health]);
  const [profile, setProfile] = useState<{ role: string; invite_code: string | null; name: string | null } | null>(null);
  const [links, setLinks] = useState<{ trainers: { id: string; name: string }[] }>({ trainers: [] });
  const [trainerCode, setTrainerCode] = useState('');
  const [myName, setMyName] = useState('');
  const loadProfile = async () => {
    const { data: { session } } = await supa.auth.getSession();
    if (!session) { setProfile(null); setLinks({ trainers: [] }); return; }
    await supa.from('liftlog_profiles').upsert({ id: session.user.id }, { onConflict: 'id', ignoreDuplicates: true });
    const { data } = await supa.from('liftlog_profiles').select('role,invite_code,name').eq('id', session.user.id).maybeSingle();
    setProfile(data); setMyName(data?.name ?? '');
    trainerApi({ action: 'mylinks' }).then((r) => setLinks({ trainers: r.trainers })).catch(() => {});
  };
  const setRole = (role: 'athlete' | 'trainer') => run(async () => {
    const { data: { session } } = await supa.auth.getSession();
    const { error } = await supa.from('liftlog_profiles').update({ role }).eq('id', session!.user.id);
    if (error) throw error;
    await loadProfile(); await refreshGate();
  });
  const saveName = () => run(async () => {
    const { data: { session } } = await supa.auth.getSession();
    const { error } = await supa.from('liftlog_profiles').update({ name: myName.trim() || null }).eq('id', session!.user.id);
    if (error) throw error;
    setMsg('Name saved');
  });
  const linkTrainer = () => run(async () => {
    const r = await trainerApi({ action: 'link', code: trainerCode });
    setTrainerCode(''); setMsg(`Linked to ${r.trainer.name}. They can now see your workouts.`); await loadProfile();
  });
  const unlinkTrainer = (id: string) => run(async () => { await trainerApi({ action: 'unlink', trainerId: id }); await loadProfile(); setMsg('Trainer unlinked'); });
  useEffect(() => { if (!banner) return; const t = setTimeout(() => setBanner(''), 6000); return () => clearTimeout(t); }, [banner]);
  useEffect(() => { if (ready) pushWidget(widgetPayload(recs, plan, today)).catch(() => {}); }, [recs, plan, today, ready]);
  // Morning: an 8 am notification, plus one question on the first open of the day. Waits for data so a logged day is not asked about.
  useEffect(() => { if (ready) scheduleMorningReminder().catch(() => {}); }, [ready]);
  useEffect(() => {
    if (!ready || !(signedIn || guest)) return;
    const t = setTimeout(async () => {
      const lastAsked = await AsyncStorage.getItem('askedRest');
      const all = recsRef.current;
      const ask = shouldAskRest({ today, lastAsked, hour: new Date().getHours(), isRest: restDates(all).has(today),
        hasActivity: all.some((r) => !r.deleted && (r.kind === 'session' || r.kind === 'cardio') && r.date === today) });
      if (!ask) return;
      await AsyncStorage.setItem('askedRest', today);
      confirmDialog('Is today a rest day?', 'Mark it and your streak stays safe.',
        () => setRecs((cur) => upsertRecord(cur, 'rest-' + today, 'wellness', today, { rest: true, source: 'Lift Log rest day' })), 'Yes, rest day');
    }, 2500); // lets the first sync land before asking
    return () => clearTimeout(t);
  }, [ready, signedIn, guest, today]);
  const rows = (ei: number): SetRow[] =>
    draft[dayKey]?.[ei] ?? Array.from({ length: day.exercises[ei].sets }, () => ({ w: '', r: '' }));
  const setRows = (ei: number, r: SetRow[]) =>
    setDraft({ ...draft, [dayKey]: day.exercises.map((_, i) => (i === ei ? r : rows(i))) });

  const isRest = restDates(recs).has(logDate);
  const hasActivity = recs.some((r) => !r.deleted && (r.kind === 'session' || r.kind === 'cardio') && r.date === logDate);
  const setRest_ = (on: boolean) => setRecs((cur) => (on
    ? upsertRecord(cur, 'rest-' + logDate, 'wellness', logDate, { rest: true, source: 'Lift Log rest day' })
    : removeRecord(cur, 'rest-' + logDate)));
  const addEx = (name: string) => { setCustom(addCustom(custom, name)); setNewEx(''); };
  const removeEx = (ei: number) => {
    setDraft({ ...draft, [PT_KEY]: custom.filter((_, i) => i !== ei).map((_, i) => rows(i < ei ? i : i + 1)) });
    setCustom(custom.filter((_, i) => i !== ei));
  };

  const session = (): Session => ({
    kind: 'session', date: logDate, day: dayKey, dayName: day.name, ts: Date.now(),
    ex: day.exercises.map((x, i): ExLog => ({ name: x.name, sets: rows(i) })),
  });

  const finish = () => {
    const s = session();
    const empty = s.ex.filter((x) => !x.sets.some((t) => t.w && t.r)).map((x) => x.name);
    confirmDialog('Finish workout?', (logDate !== today ? 'For ' + logDate + '\n' : '') + (empty.length ? 'Unfinished:\n' + empty.join('\n') : 'All exercises logged.'), () => {
      const next = finishSession(recsRef.current, s);
      const saved = next.find((r) => r.kind === 'session' && !r.deleted && r.data.date === s.date && r.data.day === s.day);
      const prs = saved ? prsFor(next, saved) : [];
      if (prs.length) setBanner('New PR: ' + prs.map((p) => `${p.name} ${p.w} lb`).join(', '));
      setRecs((cur) => finishSession(cur, s));
      setDraft({ ...draft, [dayKey]: [] });
      if (dayKey === PT_KEY) setCustom([]);
    }, 'Finish');
  };

  if (recovery) {
    return (
      <SafeAreaView style={st.root}><View style={st.pad}><View style={st.card}>
        <Text style={st.h}>Set a new password</Text>
        <TextInput style={[st.in, st.inL]} secureTextEntry placeholder="new password (10+ characters)" value={newPw} onChangeText={setNewPw} />
        <Pressable style={st.finish} onPress={savePw}><Text style={st.btnT}>SAVE PASSWORD</Text></Pressable>
        <Text>{msg}</Text>
      </View></View></SafeAreaView>
    );
  }
  if (signedIn === null || !guestLoaded) return <SafeAreaView style={st.root}><Text style={st.pad}>Loading…</Text></SafeAreaView>;
  if (!signedIn && !guest) {
    return <Welcome email={email} setEmail={setEmail} pw={pw} setPw={setPw} busy={signing} msg={msg}
      onSignIn={signIn} onForgot={forgot} onMagic={magic} onSkip={() => setGuest(true)}
      providers={OAUTH} onProvider={(p) => run(() => signInWithProvider(p))} />;
  }
  if (gate === 'checking') return <SafeAreaView style={st.root}><Text style={st.pad}>Loading…</Text></SafeAreaView>;
  if (gate === 'error') {
    return (
      <SafeAreaView style={st.root}><View style={st.pad}><View style={st.card}>
        <Text style={st.h}>Can't verify your account</Text>
        <Text>Connect to the internet and try again.</Text>
        <Pressable style={st.finish} onPress={refreshGate}><Text style={st.btnT}>RETRY</Text></Pressable>
        <Pressable style={st.btnS} onPress={() => supa.auth.signOut()}><Text style={st.link}>Sign out</Text></Pressable>
      </View></View></SafeAreaView>
    );
  }
  if (gate !== 'ok') {
    return (
      <SafeAreaView style={st.root}><View style={st.pad}><View style={st.card}>
        <Text style={st.h}>{gate === 'enroll' ? 'Set up two-step verification' : 'Enter your 6-digit code'}</Text>
        {gate === 'enroll' && !pending && <Pressable style={st.finish} onPress={startEnroll}><Text style={st.btnT}>START</Text></Pressable>}
        {gate === 'enroll' && pending && <>
          <Text selectable>Add this key to your authenticator app:{'\n'}{pending.secret}</Text>
          <Pressable style={st.btnS} onPress={() => Linking.openURL(pending.uri)}><Text style={st.link}>Open authenticator app</Text></Pressable>
        </>}
        {(gate === 'challenge' || pending) && <>
          <TextInput style={st.in} keyboardType="number-pad" maxLength={6} placeholder="123456" value={code} onChangeText={setCode} />
          <Pressable style={st.finish} onPress={confirmCode}><Text style={st.btnT}>VERIFY</Text></Pressable>
        </>}
        <Pressable style={st.btnS} onPress={() => supa.auth.signOut()}><Text style={st.link}>Sign out</Text></Pressable>
        <Text>{msg}</Text>
      </View></View></SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={st.root} edges={['top', 'bottom']}>
      <StatusBar style={dark ? 'light' : 'dark'} />
      <View style={[st.row, { justifyContent: 'space-between', paddingHorizontal: 14, paddingTop: 6 }]}>
        <Text style={st.title}>Lift Log</Text>
        <Text style={st.sub}>🔥 {streakNow.current}   {msg.startsWith('Sync failed') ? '● offline' : msg.startsWith('Synced') ? '● synced' : '○ on this phone'}</Text>
      </View>
      {!!banner && (
        <Pressable onPress={() => setBanner('')} style={[st.card, { marginHorizontal: 14, marginTop: 8, borderColor: c.gold, borderWidth: 2 }]}>
          <Text style={{ fontWeight: '700' }}>🏆 {banner}</Text>
        </Pressable>
      )}
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      {tab === 'trainer' ? <Trainer today={today} onBack={() => setTab('more')} />
        : tab === 'food' ? <Food plan={plan} recs={recs} setRecs={setRecs} today={today} />
        : tab === 'cardio' ? <Cardio recs={recs} setRecs={setRecs} today={today} />
        : tab === 'insights' ? <Insights plan={plan} recs={recs} today={today} signedIn={!!signedIn} />
        : tab === 'body' ? <Body recs={recs} setRecs={setRecs} today={today} />
        : tab === 'more' ? (
        <ScrollView contentContainerStyle={st.pad}>
          <View style={st.card}>
            <Text style={st.h}>Account</Text>
            {(['google', 'apple', 'azure'] as Provider[]).filter((p) => OAUTH.includes(p)).map((p) => (
              <Pressable key={p} style={st.finish} onPress={() => run(() => signInWithProvider(p))}>
                <Text style={st.btnT}>Continue with {p === 'azure' ? 'Microsoft' : p[0].toUpperCase() + p.slice(1)}</Text>
              </Pressable>
            ))}
            <Pressable style={st.btnS} onPress={() => setShowEmail(!showEmail)}><Text style={st.link}>Continue with email</Text></Pressable>
            {showEmail && <>
              <TextInput style={[st.in, st.inL]} autoCapitalize="none" keyboardType="email-address" placeholder="email" value={email} onChangeText={setEmail} />
              <TextInput style={[st.in, st.inL]} secureTextEntry placeholder="password" value={pw} onChangeText={setPw} />
              <Pressable style={st.finish} onPress={signIn}><Text style={st.btnT}>SIGN IN</Text></Pressable>
              <Pressable style={st.btnS} onPress={forgot}><Text style={st.link}>Forgot password?</Text></Pressable>
              <Pressable style={st.btnS} onPress={magic}><Text style={st.link}>Email me a magic link</Text></Pressable>
            </>}
            {SSO && <Pressable style={st.btnS} onPress={() => run(() => signInWithCompanySSO(email))}><Text style={st.link}>Use company SSO (enter work email above)</Text></Pressable>}
            <Pressable style={st.btnS} onPress={doSync}><Text style={st.link}>Sync now</Text></Pressable>
            <Pressable style={st.btnS} onPress={signOut}><Text style={st.link}>Sign out</Text></Pressable>
            <Pressable style={st.btnS} onPress={() => run(signOutAll)}><Text style={st.link}>Sign out everywhere</Text></Pressable>
            <Text>{msg}</Text>
          </View>
          {!!signedIn && !!profile && (
            <View style={st.card}>
              <Text style={st.h}>Coaching</Text>
              <TextInput style={[st.in, st.inL]} placeholder="Your name (shown to your trainer)" value={myName} onChangeText={setMyName} onEndEditing={saveName} />
              <Text style={st.sub}>Link a trainer: enter their invite code. They can then read your workouts and send plans. They can never edit your log.</Text>
              <View style={st.row}>
                <TextInput style={[st.in, st.inL]} autoCapitalize="characters" autoCorrect={false} placeholder="Invite code" value={trainerCode} onChangeText={setTrainerCode} />
                <Pressable style={[st.tab, { width: 80 }]} onPress={linkTrainer}><Text style={st.tabT}>Link</Text></Pressable>
              </View>
              {links.trainers.map((t) => (
                <View key={t.id} style={st.row}>
                  <Text style={{ flex: 1 }}>Trainer: {t.name}</Text>
                  <Pressable onPress={() => unlinkTrainer(t.id)}><Text style={{ color: c.warn }}>Unlink</Text></Pressable>
                </View>
              ))}
              <Pressable style={st.btnS} onPress={() => setRole(profile.role === 'trainer' ? 'athlete' : 'trainer')}>
                <Text style={st.link}>{profile.role === 'trainer' ? 'Turn off trainer mode' : "I'm a trainer (needs two-step verification)"}</Text>
              </Pressable>
              {profile.role === 'trainer' && <>
                <Text>Your invite code: <Text style={{ fontWeight: '700' }} selectable>{profile.invite_code}</Text></Text>
                <Pressable style={st.finish} onPress={() => setTab('trainer')}><Text style={st.btnT}>Open trainer view</Text></Pressable>
              </>}
            </View>
          )}
          <View style={st.card}>
            <Text style={st.h}>Apple Health</Text>
            <Text style={st.sub}>Adds your Apple Watch and Health workouts as cardio. Strength workouts and duplicates are skipped.</Text>
            {healthSupported()
              ? <Pressable style={st.finish} onPress={connectAppleHealth}><Text style={st.btnT}>{health ? 'Import again' : 'Connect Apple Health'}</Text></Pressable>
              : <Text style={st.sub}>Not available on this device.</Text>}
            <Text style={[st.h, { fontSize: 16, marginTop: 6 }]}>Or use a Shortcut (works without a paid account)</Text>
            <Text style={st.sub}>
              {'1. Open Shortcuts, tap +, and add "Find Health Samples": Type Workouts, Start Date is in the last 7 days.\n'}
              {'2. Add "Repeat with Each" over the results. Inside it add a Dictionary with these keys: start (Format Date of Start Date, ISO 8601), minutes (Duration), kcal (Active Energy), km (Distance), type (Workout type). Add the Dictionary to a variable list.\n'}
              {'3. After the loop: Get Dictionary from the list as JSON text, then URL Encode it, then "Open URLs" with  liftlog://health?data=  followed by the encoded text.\n'}
              {'4. Run it. Lift Log opens and imports. Action names differ a little between iOS versions.'}
            </Text>
            <TextInput style={[st.in, st.inL, { minHeight: 90, textAlignVertical: 'top', fontSize: 12, paddingTop: 8 }]} multiline autoCapitalize="none" autoCorrect={false}
              placeholder='Or paste the JSON here, e.g. [{"start":"2026-12-03T18:00:00Z","minutes":30,"kcal":250,"km":5,"type":"Run"}]' value={shortcutText} onChangeText={setShortcutText} />
            <Pressable style={st.btnS} onPress={() => importShortcut(shortcutText) && setShortcutText('')}><Text style={st.link}>Import pasted workouts</Text></Pressable>
            {!!healthMsg && <Text style={{ color: /^Imported/.test(healthMsg) ? c.good : c.warn }}>{healthMsg}</Text>}
          </View>
          <View style={st.card}>
            <Text style={st.h}>Appearance</Text>
            <View style={st.row}>
              {(['auto', 'light', 'dark'] as const).map((p) => (
                <Pressable key={p} style={[st.tab, pref === p && st.tabOn]} onPress={() => setPref(p)}>
                  <Text style={[st.tabT, pref === p && { color: c.plateInk }]}>{p}</Text>
                </Pressable>
              ))}
            </View>
          </View>
          {!!ids.length && (
            <View style={st.card}>
              <Text style={st.h}>Delete account</Text>
              <Text style={st.sub}>Permanently deletes your Lift Log workouts, plan and profile. Type DELETE to confirm.</Text>
              <TextInput style={[st.in, st.inL]} autoCapitalize="characters" placeholder="DELETE" value={delText} onChangeText={setDelText} />
              <Pressable style={[st.finish, { backgroundColor: c.warn }]} onPress={deleteAccount}><Text style={st.btnT}>DELETE MY DATA</Text></Pressable>
            </View>
          )}
          {!!ids.length && (
            <View style={st.card}>
              <Text style={st.h}>Security</Text>
              {pending ? <>
                <Text selectable>Key: {pending.secret}</Text>
                <Pressable style={st.btnS} onPress={() => Linking.openURL(pending.uri)}><Text style={st.link}>Open authenticator app</Text></Pressable>
                <TextInput style={st.in} keyboardType="number-pad" maxLength={6} placeholder="6-digit code" value={code} onChangeText={setCode} />
                <Pressable style={st.finish} onPress={confirmCode}><Text style={st.btnT}>VERIFY</Text></Pressable>
              </> : <>
                <Pressable style={st.btnS} onPress={startEnroll}><Text style={st.link}>Enable authenticator app (TOTP)</Text></Pressable>
                <Pressable style={st.btnS} onPress={dropMfa}><Text style={st.link}>Remove two-step verification</Text></Pressable>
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
                    ? <Pressable onPress={() => run(() => unlinkProvider(p))}><Text style={st.link}>Unlink</Text></Pressable>
                    : p !== 'email' && OAUTH.includes(p) && <Pressable onPress={() => run(() => linkProvider(p))}><Text style={st.link}>Link</Text></Pressable>}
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
              {prsFor(recs, r).map((p) => <Text key={p.name} style={{ color: c.gold, fontWeight: '700' }}>🏆 PR {p.name} {p.w} lb <Text style={st.sub}>(was {p.prev})</Text></Text>)}
              <Text>{r.data.ex.reduce((n: number, x: ExLog) => n + x.sets.reduce((v, s) => v + +s.w * +s.r, 0), 0)} lb volume</Text>
              <Pressable style={st.btnS} onPress={() => Share.share({ message: shareText(r.data) })}><Text style={st.link}>Send to trainer</Text></Pressable>
            </View>
          ))}
          {!recs.length && <Text>No sessions yet.</Text>}
        </ScrollView>
      ) : (
        <ScrollView contentContainerStyle={st.pad} keyboardShouldPersistTaps="handled">
          <View style={st.card}>
            <Text style={st.h}>{todayDay ? 'Today: ' + todayDay.name : 'Rest day'}</Text>
            <Text style={st.sub}>
              {recs.some((r) => r.kind === 'session' && !r.deleted && r.date === today) ? 'Workout done ✓' : todayDay ? 'Not logged yet' : 'Pick a day below to train anyway'}
              {' · '}🔥 {streakNow.current} day streak (best {streakNow.best})
            </Text>
          </View>
          <View style={[st.card, { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }]}>
            <Pressable accessibilityLabel="Previous day" style={st.btnS} onPress={() => pickDate(stepDate(logDate, -1, today))}><Text style={[st.h, st.link]}>◀</Text></Pressable>
            <View style={{ alignItems: 'center' }}>
              <Text style={st.h}>{dateLabel || new Date(logDate + 'T12:00:00').toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}</Text>
              {logDate !== today && <Pressable onPress={() => pickDate(today)}><Text style={st.link}>Back to today</Text></Pressable>}
            </View>
            <Pressable accessibilityLabel="Next day" disabled={logDate === today} style={[st.btnS, logDate === today && { opacity: 0.3 }]} onPress={() => pickDate(stepDate(logDate, 1, today))}><Text style={[st.h, st.link]}>▶</Text></Pressable>
          </View>
          {!hasActivity && (
            <View style={[st.card, { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }]}>
              <Text style={[st.sub, { flex: 1 }]}>{isRest ? '😴 Rest day, your streak is safe.' : 'Is this a rest day?'}</Text>
              <Pressable style={st.btnS} onPress={() => setRest_(!isRest)}><Text style={st.link}>{isRest ? 'Undo' : 'Yes, rest day'}</Text></Pressable>
            </View>
          )}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {plan.days.map((d) => (
              <Pressable key={d.key} onPress={() => setDayKey(d.key)} style={[st.chip, d.key === dayKey && st.chipOn]}>
                <Text style={st.chipT}>{d.name}</Text>
                <Text style={st.chipS}>{['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.weekday] ?? ''}</Text>
              </Pressable>
            ))}
            <Pressable onPress={() => setDayKey(PT_KEY)} style={[st.chip, dayKey === PT_KEY && st.chipOn]}>
              <Text style={st.chipT}>Trainer session</Text>
              <Text style={st.chipS}>custom</Text>
            </Pressable>
          </View>
          {dayKey === PT_KEY && (
            <View style={st.card}>
              <Text style={st.h}>Build your session</Text>
              <Text style={st.sub}>Add exercises from your plan or type your own.</Text>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <TextInput style={[st.in, st.inL, { flex: 1 }]} placeholder="exercise name" value={newEx} onChangeText={setNewEx} onSubmitEditing={() => addEx(newEx)} />
                <Pressable style={[st.finish, { marginTop: 0, paddingHorizontal: 16 }]} onPress={() => addEx(newEx)}><Text style={st.btnT}>ADD</Text></Pressable>
              </View>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
                {[...new Set(plan.days.flatMap((d) => d.exercises.map((x) => x.name)))]
                  .filter((n) => !custom.some((x) => x.name.toLowerCase() === n.toLowerCase())).map((n) => (
                  <Pressable key={n} onPress={() => addEx(n)} style={st.chip}><Text style={st.chipT}>+ {n}</Text></Pressable>
                ))}
              </View>
            </View>
          )}
          {day.exercises.map((x, ei) => {
            const last = lastSets(recs, x.name, logDate);
            const rec = recommend(x.target, last?.sets);
            return (
              <View key={x.name + ei} style={st.card}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Text style={[st.h, { flex: 1 }]}>{x.name}</Text>
                  {dayKey === PT_KEY && <Pressable accessibilityLabel={`Remove ${x.name}`} onPress={() => removeEx(ei)} style={{ padding: 6 }}><Text style={st.link}>✕</Text></Pressable>}
                </View>
                <Text style={st.sub}>Target {x.target}</Text>
                {last && <Text style={st.sub}>Last {last.date}: {last.sets.map((s) => `${s.w === '0' ? 'BW' : s.w}×${s.r}`).join(', ')}</Text>}
                <Text style={[st.sub, st.link]}>{rec.text}</Text>
                {rows(ei).map((s, si) => (
                  <View key={si} style={st.row}>
                    <Text style={st.num}>{si + 1}</Text>
                    <Pressable accessibilityLabel={`Bodyweight set ${si + 1}`} accessibilityState={{ selected: s.w === '0' }} style={[st.btnS, s.w === '0' && st.chipOn]}
                      onPress={() => setRows(ei, rows(ei).map((q, k) => (k === si ? { ...q, w: q.w === '0' ? '' : '0' } : q)))}><Text style={st.link}>BW</Text></Pressable>
                    <TextInput style={st.in} keyboardType="decimal-pad" placeholder="lb" value={s.w === '0' ? 'BW' : s.w} editable={s.w !== '0'}
                      onChangeText={(w) => setRows(ei, rows(ei).map((q, i) => (i === si ? { ...q, w } : q)))} />
                    <TextInput style={st.in} keyboardType="number-pad" placeholder="reps" value={s.r}
                      onChangeText={(r) => setRows(ei, rows(ei).map((q, i) => (i === si ? { ...q, r } : q)))} />
                    <Pressable accessibilityLabel={`Complete set ${si + 1}`} style={[st.done, !!s.w && !!s.r && st.doneOn]} onPress={() => {
                      if (!s.w && !s.r && rec.w !== null) setRows(ei, rows(ei).map((q, i) => (i === si ? { w: String(rec.w), r: String(rec.reps) } : q)));
                      setRest(restFor(x.target));
                    }}><Text style={{ color: s.w && s.r ? '#fff' : c.sub, fontSize: 18 }}>✓</Text></Pressable>
                  </View>
                ))}
                <Pressable style={st.btnS} onPress={() => setRows(ei, [...rows(ei), { w: '', r: '' }])}><Text style={st.link}>+ Set</Text></Pressable>
              </View>
            );
          })}
          <Pressable style={[st.finish, { marginBottom: 40 }]} onPress={finish}><Text style={st.btnT}>Finish workout</Text></Pressable>
        </ScrollView>
      )}
      </KeyboardAvoidingView>
      <View style={[st.tabs, { backgroundColor: c.card, borderTopWidth: 1, borderTopColor: c.border, paddingHorizontal: 4, paddingVertical: 4, gap: 0 }]}>
        {([['log', '🏋️', 'Log'], ['food', '🍽️', 'Food'], ['cardio', '🏃', 'Cardio'], ['body', '⚖️', 'Body'], ['insights', '📈', 'Insights'], ['history', '🕘', 'History'], ['more', '⚙️', 'More']] as const).map(([t, icon, label]) => (
          <Pressable key={t} accessibilityRole="tab" accessibilityState={{ selected: tab === t }} style={{ flex: 1, minHeight: 52, alignItems: 'center', justifyContent: 'center', opacity: tab === t ? 1 : 0.55 }} onPress={() => setTab(t)}>
            <Text style={{ fontSize: 20 }}>{icon}</Text>
            <Text numberOfLines={1} style={[st.tabT, { fontSize: 10, color: tab === t ? c.plate : c.sub }]}>{label}</Text>
          </Pressable>
        ))}
      </View>
      {rest > 0 && <Pressable style={st.timer} onPress={() => setRest(0)}><Text style={st.btnT}>Rest {rest}s (tap to skip)</Text></Pressable>}
    </SafeAreaView>
  );
}
