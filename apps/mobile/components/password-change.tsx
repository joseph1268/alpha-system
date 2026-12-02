import { useState } from 'react';
import { TextInput } from 'react-native';
import { ServiceError, changeOwnPassword, passwordIssues } from '@alphas/shared';
import { supabase } from '@/lib/supabase';
import { colors } from '@/lib/theme';
import { Button, Notice } from '@/components/ui';
import { Field, inputStyle } from '@/components/form';

/** Troca obrigatória da senha temporária (também usada em “Minha conta”). */
export function PasswordChange({ onDone, submitLabel }: { onDone: () => void; submitLabel: string }) {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function submit() {
    const issues = passwordIssues(password);
    if (issues.length) return setError(`A senha deve ${issues.join(', ')}.`);
    if (password !== confirm) return setError('As senhas não conferem.');
    setPending(true);
    setError(null);
    try {
      await changeOwnPassword(supabase, password);
      setPassword('');
      setConfirm('');
      onDone();
    } catch (e) {
      setError(e instanceof ServiceError ? e.message : 'Não foi possível alterar a senha.');
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      {error && <Notice tone="danger">{error}</Notice>}
      <Field label="Nova senha" hint="Mínimo de 8 caracteres, com letras e números.">
        <TextInput style={inputStyle} value={password} onChangeText={setPassword} secureTextEntry textContentType="newPassword" accessibilityLabel="Nova senha" placeholderTextColor={colors.metalLight} />
      </Field>
      <Field label="Confirme a nova senha">
        <TextInput style={inputStyle} value={confirm} onChangeText={setConfirm} secureTextEntry textContentType="newPassword" accessibilityLabel="Confirme a nova senha" onSubmitEditing={submit} />
      </Field>
      <Button title={submitLabel} onPress={submit} loading={pending} />
    </>
  );
}

