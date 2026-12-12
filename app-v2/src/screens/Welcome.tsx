import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import type { Provider } from '../auth';
import { Text, TextInput, useTheme } from '../theme';

type Props = {
  email: string; setEmail: (v: string) => void; pw: string; setPw: (v: string) => void;
  busy: boolean; msg: string;
  onSignIn: () => void; onForgot: () => void; onMagic: () => void; onSkip: () => void;
  providers: Provider[]; onProvider: (p: Provider) => void;
};

const NAMES: Record<Provider, string> = { google: 'Google', apple: 'Apple', azure: 'Microsoft' };

/** Full-bleed login: the coloured background runs under the status bar and home indicator; the form sits in a card. */
export default function Welcome(p: Props) {
  const { st, c, dark } = useTheme();
  const insets = useSafeAreaInsets();
  const field = [st.in, st.inL, { minHeight: 52, flex: 0 }];
  return (
    <View style={{ flex: 1, backgroundColor: dark ? c.bg : c.plate }}>
      <StatusBar style="light" />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24, paddingHorizontal: 20, gap: 20 }}
          keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <View style={{ alignItems: 'center', gap: 6 }}>
            <Text style={[st.title, { fontSize: 56, color: dark ? c.plate : '#ffffff' }]}>Lift Log</Text>
            <Text style={{ fontSize: 16, textAlign: 'center', color: dark ? c.sub : '#dbe7fb' }}>Your trainer's plan, with a coach in your pocket.</Text>
          </View>

          <View style={[st.card, { padding: 20, gap: 12, borderRadius: 16 }]}>
            <TextInput style={field} autoCapitalize="none" autoCorrect={false} keyboardType="email-address"
              textContentType="username" autoComplete="email" placeholder="Email" value={p.email} onChangeText={p.setEmail} />
            <TextInput style={field} secureTextEntry autoCapitalize="none" autoCorrect={false}
              textContentType="password" autoComplete="current-password" placeholder="Password" value={p.pw} onChangeText={p.setPw}
              onSubmitEditing={p.onSignIn} returnKeyType="go" />
            <Pressable style={[st.finish, p.busy && { opacity: 0.6 }]} disabled={p.busy} onPress={p.onSignIn}>
              <Text style={st.btnT}>{p.busy ? 'Signing in…' : 'Sign in'}</Text>
            </Pressable>
            {!!p.msg && <Text style={{ color: /sent|check|updated/i.test(p.msg) ? c.good : c.warn, textAlign: 'center' }}>{p.msg}</Text>}

            <View style={[st.row, { justifyContent: 'space-between' }]}>
              <Pressable style={st.btnS} onPress={p.onForgot}><Text style={st.link}>Forgot password?</Text></Pressable>
              <Pressable style={st.btnS} onPress={p.onMagic}><Text style={st.link}>Email me a link</Text></Pressable>
            </View>

            {!!p.providers.length && <>
              <Text style={[st.sub, { textAlign: 'center' }]}>or</Text>
              {p.providers.map((pr) => (
                <Pressable key={pr} style={[st.tab, { flexGrow: 0, minHeight: 52 }]} onPress={() => p.onProvider(pr)}>
                  <Text style={[st.tabT, { color: c.text, fontSize: 16 }]}>Continue with {NAMES[pr]}</Text>
                </Pressable>
              ))}
            </>}
          </View>

          <Pressable style={[st.btnS, { alignItems: 'center' }]} onPress={p.onSkip}>
            <Text style={{ color: dark ? c.sub : '#dbe7fb' }}>Use without an account</Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}
