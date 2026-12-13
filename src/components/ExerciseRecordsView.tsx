import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { db } from '@/db/client';
import { useLiveData } from '@/db/live';
import { STATS_TABLES, getExerciseRecords } from '@/db/repositories/stats';
import type { Exercise } from '@/db/schema';
import { formatSetSummary, formatWorkoutDate } from '@/lib/format';
import { estimate1RM, formatRecordValue, relevantRecordKinds } from '@/lib/records';
import { formatWeight } from '@/lib/units';
import { useSettings } from '@/stores/settings';
import { radius, spacing, useTheme } from '@/theme';

import { EmptyState } from './EmptyState';

export function ExerciseRecordsView({ exercise }: { exercise: Exercise }) {
  const { t, i18n } = useTranslation();
  const theme = useTheme();
  const unit = useSettings((s) => s.weightUnit);
  const records = useLiveData(() => getExerciseRecords(db, exercise.id), STATS_TABLES, exercise.id);
  const lang = i18n.language;
  const kinds = relevantRecordKinds(exercise.logType).filter((k) => records[k]);

  if (!kinds.length) return <EmptyState icon="trophy-outline" message={t('records.none')} />;

  return (
    <ScrollView contentContainerStyle={styles.content}>
      {kinds.map((kind) => {
        const r = records[kind]!;
        return (
          <Pressable
            key={kind}
            onPress={() => router.push(`/workout/${r.workoutId}`)}
            accessibilityRole="button"
            style={({ pressed }) => [styles.card, { backgroundColor: pressed ? theme.surfaceAlt : theme.surface }]}
          >
            <Ionicons name="trophy" size={22} color={theme.warning} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.kind, { color: theme.textMuted }]}>{t(`records.kinds.${kind}`)}</Text>
              <Text style={[styles.value, { color: theme.text }]}>{formatRecordValue(kind, r.value, unit, lang)}</Text>
              <Text style={[styles.meta, { color: theme.textMuted }]}>
                {r.set && kind !== 'maxWeight' && kind !== 'maxReps' && kind !== 'maxDuration'
                  ? `${formatSetSummary({ ...r.set, rpe: null }, exercise.logType, unit, lang)} · `
                  : ''}
                {formatWorkoutDate(r.startedAt, lang)}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={theme.textMuted} />
          </Pressable>
        );
      })}

      {exercise.logType === 'weight_reps' && records.repRecords.length ? (
        <View style={[styles.table, { backgroundColor: theme.surface }]}>
          <Text style={[styles.tableTitle, { color: theme.text }]}>{t('records.repRecords')}</Text>
          <View style={styles.tableRow}>
            {[t('records.reps'), t('records.weight'), t('records.est1RM')].map((h) => (
              <Text key={h} style={[styles.th, { color: theme.textMuted }]}>
                {h}
              </Text>
            ))}
          </View>
          {records.repRecords.map((r) => (
            <Pressable
              key={r.reps}
              onPress={() => router.push(`/workout/${r.workoutId}`)}
              style={[styles.tableRow, { borderTopColor: theme.border, borderTopWidth: StyleSheet.hairlineWidth }]}
            >
              <Text style={[styles.td, { color: theme.text }]}>{r.reps}</Text>
              <Text style={[styles.td, { color: theme.text }]}>{formatWeight(r.weight, unit, lang)}</Text>
              <Text style={[styles.td, { color: theme.textMuted }]}>
                {formatRecordValue('estimated1RM', estimate1RM(r.weight, r.reps), unit, lang)}
              </Text>
            </Pressable>
          ))}
        </View>
      ) : null}

      <Text style={[styles.hint, { color: theme.textMuted }]}>{t('records.hint')}</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.md },
  card: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, borderRadius: radius.lg, padding: spacing.lg },
  kind: { fontSize: 12, fontWeight: '600', textTransform: 'uppercase' },
  value: { fontSize: 22, fontWeight: '800', fontVariant: ['tabular-nums'] },
  meta: { fontSize: 13 },
  table: { borderRadius: radius.lg, padding: spacing.lg, gap: spacing.xs },
  tableTitle: { fontSize: 16, fontWeight: '700', marginBottom: spacing.xs },
  tableRow: { flexDirection: 'row', paddingVertical: spacing.xs + 2 },
  th: { flex: 1, fontSize: 12, fontWeight: '600', textTransform: 'uppercase' },
  td: { flex: 1, fontSize: 15, fontVariant: ['tabular-nums'] },
  hint: { fontSize: 12, textAlign: 'center' },
});
