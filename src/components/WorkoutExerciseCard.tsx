import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { memo, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { db } from '@/db/client';
import {
  addSet,
  moveWorkoutExercise,
  removeWorkoutExercise,
  setWorkoutExerciseRest,
  type WorkoutExerciseDetail,
} from '@/db/repositories/workouts';
import { getPreviousSets } from '@/db/repositories/stats';
import { formatDuration } from '@/lib/duration';
import { REST_PRESETS } from '@/lib/restTimer';
import { useSettings } from '@/stores/settings';
import { useExerciseName } from '@/lib/exerciseName';
import type { WeightUnit } from '@/lib/units';
import { setLabels } from '@/lib/workoutStats';
import { radius, spacing, useTheme } from '@/theme';

import { ActionSheet } from './ActionSheet';
import { PREVIOUS_COLUMN_WIDTH, SetRow, columnsFor } from './SetRow';

interface Props {
  item: WorkoutExerciseDetail;
  isFirst: boolean;
  isLast: boolean;
  unit: WeightUnit;
  /** Inicio de la sesión: "Anterior" es la última vez antes de esta fecha. */
  workoutStartedAt: number;
  /** 'edit' = sesión pasada: sin temporizador ni opción de descanso. */
  mode?: 'active' | 'edit';
}

export const WorkoutExerciseCard = memo(function WorkoutExerciseCard({
  item,
  isFirst,
  isLast,
  unit,
  workoutStartedAt,
  mode = 'active',
}: Props) {
  const theme = useTheme();
  const { t } = useTranslation();
  const displayName = useExerciseName();
  const [menuOpen, setMenuOpen] = useState(false);
  const [restOpen, setRestOpen] = useState(false);
  const defaultRest = useSettings((s) => s.defaultRestSeconds);
  const { workoutExercise, exercise, sets } = item;
  const restLabel = (seconds: number) => (seconds > 0 ? formatDuration(seconds) : t('rest.off'));
  const currentRest = workoutExercise.restSeconds;
  const name = displayName(exercise);
  const labels = setLabels(sets);
  const cols = columnsFor(exercise.logType);
  // No cambia durante la sesión: se lee una vez por ejercicio.
  const previous = useMemo(
    () => getPreviousSets(db, exercise.id, workoutStartedAt, workoutExercise.workoutId),
    [exercise.id, workoutStartedAt, workoutExercise.workoutId],
  );

  const confirmRemove = () =>
    Alert.alert(t('workout.removeExerciseTitle', { name }), t('workout.removeExerciseMessage'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('workout.removeExercise'),
        style: 'destructive',
        onPress: () => removeWorkoutExercise(db, workoutExercise.id),
      },
    ]);

  return (
    <View style={[styles.card, { backgroundColor: theme.surface }]}>
      <View style={styles.header}>
        <Pressable
          style={styles.titleWrap}
          onPress={() => router.push(`/exercise/${exercise.id}`)}
          accessibilityRole="link"
        >
          <Text style={[styles.title, { color: theme.primary }]} numberOfLines={2}>
            {name}
          </Text>
        </Pressable>
        <Pressable
          onPress={() => setMenuOpen(true)}
          accessibilityRole="button"
          accessibilityLabel={t('workout.exerciseOptions')}
          hitSlop={12}
        >
          <Ionicons name="ellipsis-horizontal" size={22} color={theme.textMuted} />
        </Pressable>
      </View>

      <View style={styles.columns}>
        <Text style={[styles.colLabel, styles.colSet, { color: theme.textMuted }]}>{t('workout.columns.set')}</Text>
        <Text style={[styles.colLabel, styles.colPrevious, { color: theme.textMuted }]} numberOfLines={1}>
          {t('workout.columns.previous')}
        </Text>
        {cols.weight ? <Text style={[styles.colLabel, styles.colFlex, { color: theme.textMuted }]}>{unit}</Text> : null}
        {cols.reps ? (
          <Text style={[styles.colLabel, styles.colFlex, { color: theme.textMuted }]}>{t('workout.columns.reps')}</Text>
        ) : null}
        {cols.time ? (
          <Text style={[styles.colLabel, styles.colFlex, { color: theme.textMuted }]}>{t('workout.columns.time')}</Text>
        ) : null}
        <Text style={[styles.colLabel, styles.colRpe, { color: theme.textMuted }]}>{t('workout.columns.rpe')}</Text>
        <View style={styles.colCheck} />
      </View>

      {sets.map((s, i) => (
        <SetRow
          key={s.id}
          set={s}
          label={labels[i] ?? ''}
          logType={exercise.logType}
          unit={unit}
          restSeconds={workoutExercise.restSeconds}
          startRest={mode === 'active'}
          previous={previous[i] ?? null}
        />
      ))}

      <Pressable
        onPress={() => addSet(db, workoutExercise.id)}
        accessibilityRole="button"
        style={({ pressed }) => [styles.addSet, { backgroundColor: pressed ? theme.border : theme.surfaceAlt }]}
      >
        <Ionicons name="add" size={18} color={theme.text} />
        <Text style={[styles.addSetText, { color: theme.text }]}>{t('workout.addSet')}</Text>
      </Pressable>

      <ActionSheet
        visible={menuOpen}
        title={name}
        onClose={() => setMenuOpen(false)}
        options={[
          ...(mode === 'active'
            ? [
                {
                  label: t('rest.option', { value: restLabel(currentRest ?? defaultRest) }),
                  onPress: () => setRestOpen(true),
                },
              ]
            : []),
          ...(isFirst ? [] : [{ label: t('workout.moveUp'), onPress: () => moveWorkoutExercise(db, workoutExercise.id, -1) }]),
          ...(isLast ? [] : [{ label: t('workout.moveDown'), onPress: () => moveWorkoutExercise(db, workoutExercise.id, 1) }]),
          ...(isFirst && isLast
            ? []
            : [
                {
                  label: t('workout.reorder'),
                  onPress: () => router.push({ pathname: '/reorder', params: { workoutId: workoutExercise.workoutId } }),
                },
              ]),
          { label: t('workout.removeExercise'), destructive: true, onPress: confirmRemove },
        ]}
      />
      <ActionSheet
        visible={restOpen}
        title={t('rest.pickerTitle', { name })}
        onClose={() => setRestOpen(false)}
        options={[
          {
            label: t('rest.useDefault', { value: restLabel(defaultRest) }),
            selected: currentRest == null,
            onPress: () => setWorkoutExerciseRest(db, workoutExercise.id, null),
          },
          ...REST_PRESETS.map((seconds) => ({
            label: restLabel(seconds),
            selected: currentRest === seconds,
            onPress: () => setWorkoutExerciseRest(db, workoutExercise.id, seconds),
          })),
        ]}
      />
    </View>
  );
});

const styles = StyleSheet.create({
  card: { borderRadius: radius.lg, paddingVertical: spacing.md, gap: spacing.xs },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    gap: spacing.md,
    marginBottom: spacing.xs,
  },
  titleWrap: { flex: 1 },
  title: { fontSize: 17, fontWeight: '700' },
  columns: { flexDirection: 'row', gap: spacing.sm, paddingHorizontal: spacing.md },
  colLabel: { fontSize: 12, fontWeight: '600', textAlign: 'center', textTransform: 'uppercase' },
  colSet: { width: 36 },
  colPrevious: { width: PREVIOUS_COLUMN_WIDTH },
  colFlex: { flex: 1 },
  colRpe: { width: 44 },
  colCheck: { width: 40 },
  addSet: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    marginHorizontal: spacing.md,
    marginTop: spacing.sm,
    paddingVertical: spacing.sm,
    borderRadius: radius.sm,
  },
  addSetText: { fontSize: 15, fontWeight: '600' },
});
