import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { Provider } from '../auth';
import { Text, TextInput, useTheme } from '../theme';

type Props = {
  email: string; setEmail: (v: string) => void; pw: string; setPw: (v: string) => void;
  busy: boolean; msg: string;
  onSignIn: () => void; onForgot: () => void; onMagic: () => void; onSkip: () => void;
  providers: Provider[]; onProvider: (p: Provider) => void;
};

const NAMES: Record<Provider, string> = { google: 'Google', apple: 'Apple', azure: 'Microsoft' };

export default function Welcome(p: Props) {
  const { st, c } = useTheme();
  return (
    <SafeAreaView style={st.root}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: 24, gap: 12 }} keyboardShouldPersistTaps="handled">
          <Text style={[st.title, { fontSize: 52, textAlign: 'center', color: c.plate }]}>Lift Log</Text>
          <Text style={[st.sub, { textAlign: 'center', fontSize: 16, marginBottom: 16 }]}>Your trainer's plan, with a coach in your pocket.</Text>

          <TextInput style={[st.in, st.inL, { minHeight: 52 }]} autoCapitalize="none" autoCorrect={false} keyboardType="email-address"
            textContentType="username" autoComplete="email" placeholder="Email" value={p.email} onChangeText={p.setEmail} />
          <TextInput style={[st.in, st.inL, { minHeight: 52 }]} secureTextEntry autoCapitalize="none" autoCorrect={false}
            textContentType="password" autoComplete="current-password" placeholder="Password" value={p.pw} onChangeText={p.setPw}
            onSubmitEditing={p.onSignIn} returnKeyType="go" />
          <Pressable style={[st.finish, p.busy && { opacity: 0.6 }]} disabled={p.busy} onPress={p.onSignIn}>
            <Text style={st.btnT}>{p.busy ? 'Signing in…' : 'Sign in'}</Text>
          </Pressable>
          {!!p.msg && <Text style={{ color: /sent|check|updated/i.test(p.msg) ? c.good : c.warn, textAlign: 'center' }}>{p.msg}</Text>}

          <View style={[st.row, { justifyContent: 'space-between' }]}>
            <Pressable style={st.btnS} onPress={p.onForgot}><Text style={st.link}>Forgot password?</Text></Pressable>
            <Pressable style={st.btnS} onPress={p.onMagic}><Text style={st.link}>Email me a sign-in link</Text></Pressable>
          </View>

          {!!p.providers.length && <>
            <Text style={[st.sub, { textAlign: 'center' }]}>or</Text>
            {p.providers.map((pr) => (
              <Pressable key={pr} style={[st.tab, { flexGrow: 0, minHeight: 52 }]} onPress={() => p.onProvider(pr)}>
                <Text style={[st.tabT, { color: c.text, fontSize: 16 }]}>Continue with {NAMES[pr]}</Text>
              </Pressable>
            ))}
          </>}

          <Pressable style={[st.btnS, { alignItems: 'center', marginTop: 12 }]} onPress={p.onSkip}>
            <Text style={st.sub}>Use without an account</Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
