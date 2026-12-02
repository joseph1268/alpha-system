import { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { ChevronRight } from 'lucide-react-native';
import { calculateAge, listMembers } from '@alphas/shared';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import { useData } from '@/lib/use-data';
import { colors } from '@/lib/theme';
import { Badge, Card, Empty, Loading, Notice, Screen, T } from '@/components/ui';
import { inputStyle } from '@/components/form';

export default function Members() {
  const { isLeader } = useAuth();
  const [q, setQ] = useState('');
  const { data, error, loading, refreshing, reload } = useData(() => listMembers(supabase, {}));
  if (!isLeader) return <Screen><Notice tone="danger">Acesso restrito aos líderes.</Notice></Screen>;
  if (loading) return <Screen scroll={false}><Loading /></Screen>;
  const list = (data ?? []).filter((m) => m.full_name.toLowerCase().includes(q.toLowerCase()));
  return (
    <Screen refreshing={refreshing} onRefresh={reload}>
      {error && <Notice tone="danger">{error}</Notice>}
      <TextInput style={inputStyle} placeholder="Buscar integrante" placeholderTextColor={colors.metalLight} value={q} onChangeText={setQ} accessibilityLabel="Buscar integrante" />
      {list.length === 0 ? <Card><Empty title="Nenhum integrante encontrado" /></Card> : (
        <Card style={{ padding: 0, gap: 0 }}>
          {list.map((m, i) => (
            <Pressable key={m.id} onPress={() => router.push(`/integrante/${m.id}`)} accessibilityRole="button"
              style={{ flexDirection: 'row', alignItems: 'center', padding: 14, gap: 10, borderTopWidth: i ? 1 : 0, borderTopColor: colors.metal }}>
              <View style={{ flex: 1, gap: 2 }}>
                <T variant="label">{m.full_name}</T>
                <T variant="small">{m.current_class} · {calculateAge(m.birth_date)} anos</T>
              </View>
              {m.status === 'inactive' && <Badge label="Inativo" />}
              <ChevronRight color={colors.mist} size={18} />
            </Pressable>
          ))}
        </Card>
      )}
      <T variant="small">Cadastro, edição e dados privados são gerenciados no sistema web.</T>
    </Screen>
  );
}
