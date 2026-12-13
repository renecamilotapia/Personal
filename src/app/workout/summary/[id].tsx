import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { ComparisonLine } from '@/components/ComparisonLine';
import { WorkoutRecordsList } from '@/components/WorkoutRecordsList';
import { db } from '@/db/client';
import { getWorkoutComparisons, getWorkoutRecords } from '@/db/repositories/stats';
import { getWorkoutDetail } from '@/db/repositories/workouts';
import { formatDuration } from '@/lib/duration';
import { useExerciseName } from '@/lib/exerciseName';
import { formatWeight } from '@/lib/units';
import { setVolume, summarizeWorkout } from '@/lib/workoutStats';
import { useSettings } from '@/stores/settings';
import { radius, spacing, useTheme } from '@/theme';

export default function WorkoutSummaryScreen() {
  const { id, discarded } = useLocalSearchParams<{ id: string; discarded?: string }>();
  const { t, i18n } = useTranslation();
  const theme = useTheme();
  const unit = useSettings((s) => s.weightUnit);
  const displayName = useExerciseName();
  // La sesión ya está cerrada: no cambia, basta con leerla una vez.
  const detail = useMemo(() => getWorkoutDetail(db, id), [id]);
  const records = useMemo(() => getWorkoutRecords(db, id), [id]);
  const comparisons = useMemo(() => getWorkoutComparisons(db, id), [id]);
  if (!detail) return null;

  const summary = summarizeWorkout(detail.workout, detail.exercises);
  const discardedCount = Number(discarded ?? 0);

  const stats = [
    { label: t('summary.duration'), value: formatDuration(summary.durationSeconds) },
    { label: t('summary.volume'), value: formatWeight(summary.volumeKg, unit, i18n.language) },
    { label: t('summary.sets'), value: String(summary.completedSets) },
    { label: t('summary.exercises'), value: String(summary.exerciseCount) },
  ];

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <View style={styles.hero}>
        <Ionicons name="trophy" size={48} color={theme.warning} />
        <Text style={[styles.title, { color: theme.text }]}>{t('summary.title')}</Text>
        <Text style={[styles.subtitle, { color: theme.textMuted }]}>{detail.workout.name}</Text>
      </View>

      <View style={styles.grid}>
        {stats.map((s) => (
          <View key={s.label} style={[styles.stat, { backgroundColor: theme.surface }]}>
            <Text style={[styles.statValue, { color: theme.text }]}>{s.value}</Text>
            <Text style={[styles.statLabel, { color: theme.textMuted }]}>{s.label}</Text>
          </View>
        ))}
      </View>

      <WorkoutRecordsList records={records} />

      <View style={[styles.card, { backgroundColor: theme.surface }]}>
        {detail.exercises.map(({ workoutExercise, exercise, sets }) => {
          const volume = sets.reduce((acc, s) => acc + setVolume(s), 0);
          // Un ejercicio repetido en la sesión se compara una sola vez (va junto).
          const first =
            detail.exercises.find((e) => e.exercise.id === exercise.id)?.workoutExercise.id === workoutExercise.id;
          const comparison = first ? comparisons.get(exercise.id) : undefined;
          return (
            <View key={workoutExercise.id} style={styles.exerciseBlock}>
              <View style={styles.exerciseRow}>
                <Text style={[styles.exerciseName, { color: theme.text }]} numberOfLines={1}>
                  {sets.length} × {displayName(exercise)}
                </Text>
                {volume > 0 ? (
                  <Text style={{ color: theme.textMuted }}>{formatWeight(volume, unit, i18n.language)}</Text>
                ) : null}
              </View>
              {comparison ? <ComparisonLine comparison={comparison} unit={unit} /> : null}
            </View>
          );
        })}
      </View>

      {discardedCount > 0 ? (
        <Text style={[styles.discarded, { color: theme.textMuted }]}>
          {t('summary.discarded', { count: discardedCount })}
        </Text>
      ) : null}

      <Button title={t('summary.done')} onPress={() => router.back()} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.lg },
  hero: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.lg },
  title: { fontSize: 24, fontWeight: '800' },
  subtitle: { fontSize: 16 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  stat: { flexBasis: '47%', flexGrow: 1, borderRadius: radius.lg, padding: spacing.lg, gap: spacing.xs },
  statValue: { fontSize: 22, fontWeight: '800', fontVariant: ['tabular-nums'] },
  statLabel: { fontSize: 13, fontWeight: '600', textTransform: 'uppercase' },
  card: { borderRadius: radius.lg, padding: spacing.lg, gap: spacing.md },
  exerciseBlock: { gap: 2 },
  exerciseRow: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md },
  exerciseName: { flex: 1, fontSize: 15, fontWeight: '500' },
  discarded: { textAlign: 'center', fontSize: 13 },
});
