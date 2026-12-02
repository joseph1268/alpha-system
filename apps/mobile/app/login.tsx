import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { MOTTO, CLUB_NAME } from '@alphas/shared';
import { useAuth } from '@/lib/auth';
import { env, isConfigured } from '@/lib/env';
import { colors, fonts } from '@/lib/theme';
import { Button, Notice, T } from '@/components/ui';
import { Field, inputStyle } from '@/components/form';
import { Wolf } from '@/components/wolf';

export default function Login() {
  const { signIn } = useAuth();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function submit() {
    setPending(true);
    setError(null);
    const err = await signIn(identifier, password);
    setPending(false);
    if (err) return setError(err);
    router.replace('/');
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: colors.abyss }}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: 24, gap: 24 }} keyboardShouldPersistTaps="handled">
        <View style={{ alignItems: 'center', gap: 6 }}>
          <Wolf size={120} />
          <T style={{ fontFamily: fonts.display, fontSize: 44, letterSpacing: 6, lineHeight: 46 }}>ALPHAS</T>
          <T style={{ fontFamily: fonts.displaySemi, fontSize: 16, letterSpacing: 9, color: colors.sky, marginTop: -6 }}>SYSTEM</T>
          <T style={{ fontFamily: fonts.displaySemi, fontSize: 15, letterSpacing: 1.2, textAlign: 'center', marginTop: 12, color: colors.ice }}>{MOTTO}</T>
          <T variant="small">{CLUB_NAME} · Unidade Alphas</T>
        </View>

        <View style={{ backgroundColor: colors.graphite, borderRadius: 14, borderWidth: 1, borderColor: colors.metal, padding: 20, gap: 14 }}>
          <T variant="title">Entrar na alcateia</T>
          {!isConfigured && <Notice tone="warning">App sem configuração do servidor. Defina EXPO_PUBLIC_SUPABASE_URL e EXPO_PUBLIC_SUPABASE_ANON_KEY (veja .env.example).</Notice>}
          {error && <Notice tone="danger">{error}</Notice>}
          <Field label="Usuário ou e-mail">
            <TextInput style={inputStyle} value={identifier} onChangeText={setIdentifier} autoCapitalize="none" autoCorrect={false}
              placeholder="ex.: joao.silva" placeholderTextColor={colors.metalLight} textContentType="username" autoComplete="username" accessibilityLabel="Usuário ou e-mail" />
          </Field>
          <Field label="Senha">
            <TextInput style={inputStyle} value={password} onChangeText={setPassword} secureTextEntry textContentType="password"
              autoComplete="password" onSubmitEditing={submit} accessibilityLabel="Senha" />
          </Field>
          <Button title="Entrar" onPress={submit} loading={pending} disabled={!isConfigured} />
          <T variant="small" style={{ textAlign: 'center' }}>Esqueceu a senha? Integrantes: fale com um líder. Líderes: use “Esqueci minha senha” no sistema web.</T>
        </View>
        {env.siteUrl ? (
          <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 20 }}>
            <Button variant="ghost" title="Privacidade" onPress={() => WebBrowser.openBrowserAsync(`${env.siteUrl}/privacidade`)} />
            <Button variant="ghost" title="Termos de uso" onPress={() => WebBrowser.openBrowserAsync(`${env.siteUrl}/termos`)} />
          </View>
        ) : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
