import { Ionicons } from '@expo/vector-icons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { ActionSheet } from '@/components/ActionSheet';
import { ComparisonLine } from '@/components/ComparisonLine';
import { EmptyState } from '@/components/EmptyState';
import { WorkoutRecordsList } from '@/components/WorkoutRecordsList';
import { db } from '@/db/client';
import { deleteWorkout } from '@/db/repositories/history';
import { saveWorkoutAsRoutine } from '@/db/repositories/routines';
import { getWorkoutComparisons, getWorkoutRecords } from '@/db/repositories/stats';
import { useWorkoutDetail } from '@/hooks/useActiveWorkout';
import { formatDuration } from '@/lib/duration';
import { useExerciseName } from '@/lib/exerciseName';
import { formatSetSummary, formatTime, formatWorkoutDate } from '@/lib/format';
import { formatWeight } from '@/lib/units';
import { setLabels, summarizeWorkout } from '@/lib/workoutStats';
import { useSettings } from '@/stores/settings';
import { radius, spacing, useTheme } from '@/theme';

export default function WorkoutDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, i18n } = useTranslation();
  const theme = useTheme();
  const unit = useSettings((s) => s.weightUnit);
  const displayName = useExerciseName();
  const detail = useWorkoutDetail(id);
  const [menuOpen, setMenuOpen] = useState(false);
  const [deleted, setDeleted] = useState(false);
  // Se recalcula cuando cambia la sesión (p. ej. tras editarla).
  const records = useMemo(() => (detail && !deleted ? getWorkoutRecords(db, id) : []), [detail, deleted, id]);
  const comparisons = useMemo(
    () => (detail && !deleted ? getWorkoutComparisons(db, id) : new Map<string, never>()),
    [detail, deleted, id],
  );

  if (deleted) return null;
  if (!detail) return <EmptyState icon="alert-circle-outline" message={t('history.notFound')} />;

  const { workout, exercises } = detail;
  const lang = i18n.language;
  const summary = summarizeWorkout(workout, exercises);

  const confirmDelete = () =>
    Alert.alert(t('history.deleteTitle'), t('history.deleteMessage'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () => {
          setDeleted(true);
          deleteWorkout(db, workout.id);
          router.back();
        },
      },
    ]);

  return (
    <>
      <Stack.Screen
        options={{
          title: '',
          headerRight: () => (
            <Pressable
              onPress={() => setMenuOpen(true)}
              accessibilityRole="button"
              accessibilityLabel={t('history.options')}
              hitSlop={12}
            >
              <Ionicons name="ellipsis-horizontal-circle-outline" size={26} color={theme.primary} />
            </Pressable>
          ),
        }}
      />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.hero}>
          <Text style={[styles.name, { color: theme.text }]}>{workout.name}</Text>
          <Text style={[styles.date, { color: theme.textMuted }]}>
            {formatWorkoutDate(workout.startedAt, lang)} · {formatTime(workout.startedAt, lang)}
          </Text>
        </View>

        <View style={styles.stats}>
          {[
            [t('summary.duration'), formatDuration(summary.durationSeconds)],
            [t('summary.volume'), formatWeight(summary.volumeKg, unit, lang)],
            [t('summary.sets'), String(summary.completedSets)],
          ].map(([label, value]) => (
            <View key={label} style={[styles.stat, { backgroundColor: theme.surface }]}>
              <Text style={[styles.statValue, { color: theme.text }]}>{value}</Text>
              <Text style={[styles.statLabel, { color: theme.textMuted }]}>{label}</Text>
            </View>
          ))}
        </View>

        <WorkoutRecordsList records={records} />

        {workout.notes ? (
          <View style={[styles.card, { backgroundColor: theme.surface }]}>
            <Text style={{ color: theme.text, fontSize: 15 }}>{workout.notes}</Text>
          </View>
        ) : null}

        {exercises.map(({ workoutExercise, exercise, sets }) => {
          const labels = setLabels(sets);
          // Un ejercicio repetido en la sesión se compara una sola vez (va junto).
          const first = exercises.find((e) => e.exercise.id === exercise.id)?.workoutExercise.id === workoutExercise.id;
          const comparison = first ? comparisons.get(exercise.id) : undefined;
          return (
            <View key={workoutExercise.id} style={[styles.card, { backgroundColor: theme.surface }]}>
              <Pressable onPress={() => router.push(`/exercise/${exercise.id}`)} accessibilityRole="link">
                <Text style={[styles.exerciseName, { color: theme.primary }]}>{displayName(exercise)}</Text>
              </Pressable>
              {sets.map((s, i) => (
                <View key={s.id} style={styles.setRow}>
                  <Text style={[styles.setLabel, { color: theme.textMuted }]}>{labels[i]}</Text>
                  <Text style={[styles.setText, { color: theme.text }]}>
                    {formatSetSummary(s, exercise.logType, unit, lang)}
                  </Text>
                </View>
              ))}
              {comparison ? <ComparisonLine comparison={comparison} unit={unit} /> : null}
            </View>
          );
        })}
      </ScrollView>

      <ActionSheet
        visible={menuOpen}
        onClose={() => setMenuOpen(false)}
        options={[
          { label: t('history.edit'), onPress: () => router.push(`/workout/${workout.id}/edit`) },
          {
            label: t('routines.saveAsRoutine'),
            onPress: () => {
              const routineId = saveWorkoutAsRoutine(db, workout.id, workout.name);
              if (routineId) router.push({ pathname: '/routine/[id]/edit', params: { id: routineId, isNew: '1' } });
            },
          },
          { label: t('history.delete'), destructive: true, onPress: confirmDelete },
        ]}
      />
    </>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xl * 2 },
  hero: { gap: spacing.xs },
  name: { fontSize: 24, fontWeight: '800' },
  date: { fontSize: 15 },
  stats: { flexDirection: 'row', gap: spacing.sm },
  stat: { flex: 1, borderRadius: radius.lg, padding: spacing.md, gap: 2 },
  statValue: { fontSize: 17, fontWeight: '800', fontVariant: ['tabular-nums'] },
  statLabel: { fontSize: 11, fontWeight: '600', textTransform: 'uppercase' },
  card: { borderRadius: radius.lg, padding: spacing.lg, gap: spacing.sm },
  exerciseName: { fontSize: 17, fontWeight: '700' },
  setRow: { flexDirection: 'row', gap: spacing.md },
  setLabel: { width: 24, fontSize: 15, fontWeight: '700', textAlign: 'center' },
  setText: { fontSize: 15, fontVariant: ['tabular-nums'] },
});
