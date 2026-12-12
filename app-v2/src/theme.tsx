import { createContext, ReactNode, useContext, useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text as RNText, TextInput as RNTextInput, TextInputProps, TextProps, useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

export type Pref = 'auto' | 'light' | 'dark';

// Same palette as v1 (www/index.html), light and dark.
const LIGHT = { bg: '#eef1f5', card: '#ffffff', text: '#18202b', sub: '#5d6878', border: '#d5dbe4', soft: '#e2e8f2', plate: '#1f5fbf', plateInk: '#ffffff', good: '#1e8a4c', warn: '#c2410c', gold: '#b7791f' };
const DARK = { bg: '#10151d', card: '#18202b', text: '#e8edf4', sub: '#93a0b3', border: '#2a3545', soft: '#202b3a', plate: '#4d8ae6', plateInk: '#0b1220', good: '#3fbf76', warn: '#f08a4b', gold: '#e0b04a' };
export type Colors = typeof LIGHT;

export const FONT = { body: 'Barlow_500Medium', bold: 'Barlow_700Bold', display: 'BarlowCondensed_700Bold', displayHeavy: 'BarlowCondensed_800ExtraBold' };

const makeStyles = (c: Colors) => StyleSheet.create({
  root: { flex: 1, backgroundColor: c.bg },
  pad: { padding: 14, gap: 12 },
  title: { fontFamily: FONT.displayHeavy, fontSize: 30, letterSpacing: 0.5, textTransform: 'uppercase' },
  tabs: { flexDirection: 'row', gap: 4, paddingHorizontal: 10, paddingVertical: 8 },
  tab: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 10, borderWidth: 1, borderColor: c.border, backgroundColor: c.card },
  tabOn: { backgroundColor: c.plate, borderColor: c.plate },
  tabT: { fontFamily: FONT.display, fontSize: 13, letterSpacing: 0.3, textTransform: 'uppercase', color: c.sub },
  card: { backgroundColor: c.card, borderWidth: 1, borderColor: c.border, borderRadius: 12, padding: 12, gap: 6 },
  h: { fontFamily: FONT.display, fontSize: 20, letterSpacing: 0.3 },
  sub: { color: c.sub, fontSize: 13 },
  row: { flexDirection: 'row', gap: 8, marginTop: 4, alignItems: 'center' },
  in: { flex: 1, minHeight: 44, borderWidth: 1, borderColor: c.border, backgroundColor: c.soft, borderRadius: 8, paddingHorizontal: 10, fontSize: 18, textAlign: 'center', fontVariant: ['tabular-nums'] },
  inL: { textAlign: 'left', fontSize: 16 },
  num: { width: 28, textAlign: 'center', fontFamily: FONT.display, color: c.sub },
  done: { width: 40, height: 40, borderRadius: 20, borderWidth: 2, borderColor: c.border, alignItems: 'center', justifyContent: 'center' },
  doneOn: { backgroundColor: c.good, borderColor: c.good },
  btnS: { minHeight: 44, justifyContent: 'center' },
  link: { color: c.plate, fontFamily: FONT.bold },
  chip: { flexBasis: '31.5%', flexGrow: 1, minHeight: 48, justifyContent: 'center', alignItems: 'center', borderRadius: 10, borderWidth: 1, borderColor: c.border, backgroundColor: c.card, paddingVertical: 6 },
  chipOn: { borderColor: c.plate, borderWidth: 2 },
  chipT: { fontFamily: FONT.display, fontSize: 15, textAlign: 'center' },
  chipS: { fontSize: 11, color: c.sub },
  finish: { backgroundColor: c.plate, minHeight: 52, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  btnT: { color: c.plateInk, fontFamily: FONT.display, fontSize: 16, letterSpacing: 0.6, textTransform: 'uppercase' },
  timer: { position: 'absolute', bottom: 90, alignSelf: 'center', backgroundColor: c.plate, paddingHorizontal: 18, paddingVertical: 12, borderRadius: 24 },
});

type Ctx = { c: Colors; st: ReturnType<typeof makeStyles>; pref: Pref; setPref: (p: Pref) => void; dark: boolean };
const ThemeCtx = createContext<Ctx>(null as any);
export const useTheme = () => useContext(ThemeCtx);

/** Auto follows the phone's setting; the choice is remembered. */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const sys = useColorScheme();
  const [pref, setPrefState] = useState<Pref>('auto');
  useEffect(() => { AsyncStorage.getItem('theme').then((p) => p && setPrefState(p as Pref)); }, []);
  const setPref = (p: Pref) => { setPrefState(p); AsyncStorage.setItem('theme', p); };
  const dark = pref === 'dark' || (pref === 'auto' && sys === 'dark');
  const value = useMemo(() => { const c = dark ? DARK : LIGHT; return { c, st: makeStyles(c), pref, setPref, dark }; }, [dark, pref]);
  return <ThemeCtx.Provider value={value}>{children}</ThemeCtx.Provider>;
}

// Themed drop-ins. Colour and font first, caller's style after, so explicit colours still win.
export const Text = (p: TextProps) => {
  const { c } = useTheme();
  const flat = StyleSheet.flatten(p.style) ?? {};
  const bold = flat.fontWeight === '700' || flat.fontWeight === 'bold' || flat.fontWeight === '600';
  return <RNText {...p} style={[{ color: c.text, fontFamily: bold ? FONT.bold : FONT.body }, p.style, bold && { fontWeight: 'normal' }]} />;
};
export const TextInput = (p: TextInputProps) => {
  const { c } = useTheme();
  return <RNTextInput placeholderTextColor={c.sub} {...p} style={[{ color: c.text, fontFamily: FONT.bold }, p.style]} />;
};
