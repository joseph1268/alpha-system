import { useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, TextInput, View } from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import type { EvaluationItemInput, Score } from '@alphas/types';
import {
  MAX_WEEKLY_SCORE, MIN_COMMENT_LENGTH, ServiceError, calculateTotal, currentSunday, findEvaluation, formatDateBR, getMember, isSunday,
  listCategories, listScoreLevels, saveEvaluation, validateForFinalize,
} from '@alphas/shared';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { useData } from '@/lib/use-data';
import { colors, fonts } from '@/lib/theme';
import { Button, Card, Loading, Notice, ProgressBar, Screen, T } from '@/components/ui';
import { inputStyle } from '@/components/form';

type Item = { score: Score | null; comment: string };
const SCORE_COLOR: Record<number, string> = { 0: colors.danger, 20: colors.warning, 40: colors.success };

export default function LaunchEvaluation() {
  const { isLeader } = useAuth();
  const { memberId, domingo } = useLocalSearchParams<{ memberId: string; domingo?: string }>();
  const sunday = domingo && isSunday(domingo) ? domingo : currentSunday();
  const { data, error, loading } = useData(async () => {
    const [member, cats, levels, existing] = await Promise.all([
      getMember(supabase, memberId), listCategories(supabase), listScoreLevels(supabase), findEvaluation(supabase, memberId, sunday),
    ]);
    return { member, cats, levels, existing };
  }, [memberId, sunday]);

  const [items, setItems] = useState<Record<string, Item>>({});
  const [showMissing, setShowMissing] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (!data) return;
    setItems(Object.fromEntries(data.cats.map((c) => {
      const it = data.existing?.items.find((i) => i.category_id === c.id);
      return [c.id, { score: (it?.score ?? null) as Score | null, comment: it?.comment ?? '' }];
    })));
  }, [data]);

  const list = useMemo(() => (data?.cats ?? []).map((c) => ({ category_id: c.id, score: items[c.id]?.score ?? null, comment: items[c.id]?.comment ?? '' })), [data, items]);

  if (!isLeader) return <Screen><Notice tone="danger">Somente líderes podem lançar avaliações.</Notice></Screen>;
  if (loading || !data) return <Screen scroll={false}>{error ? <Notice tone="danger">{error}</Notice> : <Loading />}</Screen>;
  if (data.existing?.status === 'finalized') {
    return (
      <Screen>
        <Notice>Esta avaliação já foi finalizada. Correções exigem motivo e ficam na auditoria; faça-as pelo sistema web.</Notice>
        <Button title="Ver avaliação" onPress={() => router.replace(`/avaliacao/${data.existing!.id}`)} />
      </Screen>
    );
  }

  const total = calculateTotal(list);
  const validation = validateForFinalize(list, data.cats);
  const missing = new Map(validation.missing.map((m) => [m.category_id, m]));
  const levelLabel = new Map(data.levels.map((l) => [l.points, l.label]));

  async function submit(finalize: boolean) {
    if (finalize && !validation.ok) {
      setShowMissing(true);
      setMsg(`Faltam ${validation.missing.length} categoria(s): ${validation.missing.map((m) => m.name).join(', ')}.`);
      return;
    }
    setPending(true);
    setMsg(null);
    try {
      const payload: EvaluationItemInput[] = list.map((i) => ({ category_id: i.category_id, score: i.score as Score | null, comment: i.comment.trim() || null }));
      await saveEvaluation(supabase, { memberId, sunday, items: payload, finalize });
      if (finalize) {
        Alert.alert('Avaliação finalizada', `${data!.member?.full_name}: ${total} pontos. O integrante foi avisado.`);
        router.back();
      } else {
        setMsg('Rascunho salvo.');
      }
    } catch (e) {
      setMsg(e instanceof ServiceError ? e.message : 'Não foi possível salvar.');
    } finally {
      setPending(false);
    }
  }

  return (
    <Screen>
      <Stack.Screen options={{ title: data.member?.full_name ?? 'Avaliação' }} />
      <T variant="muted">Domingo {formatDateBR(sunday)}</T>
      {msg && <Notice tone={msg === 'Rascunho salvo.' ? 'info' : 'danger'}>{msg}</Notice>}
      {data.cats.map((c, idx) => {
        const it = items[c.id] ?? { score: null, comment: '' };
        const miss = showMissing ? missing.get(c.id) : undefined;
        return (
          <Card key={c.id} style={miss ? { borderColor: colors.danger } : undefined}>
            <T variant="heading">{idx + 1}. {c.name}</T>
            {c.description ? <T variant="small">{c.description}</T> : null}
            <View style={{ flexDirection: 'row', gap: 8 }} accessibilityRole="radiogroup" accessibilityLabel={`Pontuação de ${c.name}`}>
              {([0, 20, 40] as const).map((p) => {
                const on = it.score === p;
                return (
                  <Pressable key={p} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={`${p} pontos, ${levelLabel.get(p) ?? ''}`}
                    onPress={() => setItems((s) => ({ ...s, [c.id]: { ...it, score: p } }))}
                    style={{ flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: 6, borderWidth: 1, borderColor: on ? SCORE_COLOR[p] : colors.metal, backgroundColor: on ? SCORE_COLOR[p] + '26' : 'transparent' }}>
                    <T style={{ fontFamily: fonts.display, fontSize: 24 }}>{p}</T>
                    <T variant="small" style={{ textAlign: 'center', fontSize: 11 }}>{levelLabel.get(p)}</T>
                  </Pressable>
                );
              })}
            </View>
            <TextInput
              style={[inputStyle, { minHeight: 64, paddingTop: 10, textAlignVertical: 'top' }, miss?.missingComment ? { borderColor: colors.danger } : null]}
              multiline maxLength={1000} value={it.comment} placeholder="Comentário obrigatório (claro e construtivo)" placeholderTextColor={colors.metalLight}
              accessibilityLabel={`Comentário de ${c.name}`}
              onChangeText={(t) => setItems((s) => ({ ...s, [c.id]: { ...it, comment: t } }))}
            />
            {miss && <T variant="small" style={{ color: colors.danger }}>{miss.missingScore ? 'Escolha a pontuação. ' : ''}{miss.missingComment ? `Comentário com ao menos ${MIN_COMMENT_LENGTH} caracteres.` : ''}</T>}
          </Card>
        );
      })}
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
          <T style={{ fontFamily: fonts.display, fontSize: 34 }}>{total}</T>
          <T variant="muted">/ {MAX_WEEKLY_SCORE} pts · {data.cats.length - validation.missing.length}/{data.cats.length} completas</T>
        </View>
        <ProgressBar value={total} max={MAX_WEEKLY_SCORE} />
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Button variant="secondary" title="Salvar rascunho" onPress={() => submit(false)} loading={pending} style={{ flex: 1 }} />
          <Button title="Finalizar" onPress={() => submit(true)} loading={pending} style={{ flex: 1 }} />
        </View>
      </Card>
    </Screen>
  );
}
