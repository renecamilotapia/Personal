import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { memo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { db } from '@/db/client';
import {
  RoutineSetValidationException,
  addRoutineSet,
  deleteRoutineSet,
  moveRoutineExercise,
  removeRoutineExercise,
  setRoutineExerciseRest,
  updateRoutineSet,
  type RoutineExerciseDetail,
  type RoutineSetPatch,
} from '@/db/repositories/routines';
import { SET_TYPES, type RoutineSet, type SetType } from '@/db/schema';
import { formatDuration, parseDurationInput } from '@/lib/duration';
import { useExerciseName } from '@/lib/exerciseName';
import { REST_PRESETS } from '@/lib/restTimer';
import { fromKg, parseWeightInput, roundForDisplay, toKg, type WeightUnit } from '@/lib/units';
import { setLabels } from '@/lib/workoutStats';
import { useSettings } from '@/stores/settings';
import { radius, spacing, useTheme } from '@/theme';

import { ActionSheet } from './ActionSheet';
import { NumericCell, columnsFor } from './SetRow';

interface Props {
  item: RoutineExerciseDetail;
  isFirst: boolean;
  isLast: boolean;
  unit: WeightUnit;
}

/** Ejercicio dentro del editor de rutinas: series objetivo, tipo y descanso. */
export const RoutineExerciseCard = memo(function RoutineExerciseCard({ item, isFirst, isLast, unit }: Props) {
  const theme = useTheme();
  const { t } = useTranslation();
  const displayName = useExerciseName();
  const defaultRest = useSettings((s) => s.defaultRestSeconds);
  const [menuOpen, setMenuOpen] = useState(false);
  const [restOpen, setRestOpen] = useState(false);
  const { routineExercise, exercise, sets } = item;
  const name = displayName(exercise);
  const labels = setLabels(sets);
  const cols = columnsFor(exercise.logType);
  const restLabel = (seconds: number) => (seconds > 0 ? formatDuration(seconds) : t('rest.off'));
  const currentRest = routineExercise.restSeconds;

  const confirmRemove = () =>
    Alert.alert(t('workout.removeExerciseTitle', { name }), undefined, [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('workout.removeExercise'),
        style: 'destructive',
        onPress: () => removeRoutineExercise(db, routineExercise.id),
      },
    ]);

  return (
    <View style={[styles.card, { backgroundColor: theme.surface }]}>
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.title, { color: theme.text }]} numberOfLines={2}>
            {name}
          </Text>
          <Text style={[styles.rest, { color: theme.textMuted }]}>
            {t('rest.option', { value: restLabel(currentRest ?? defaultRest) })}
          </Text>
        </View>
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
        {cols.weight ? <Text style={[styles.colLabel, styles.colFlex, { color: theme.textMuted }]}>{unit}</Text> : null}
        {cols.reps ? (
          <Text style={[styles.colLabel, styles.colFlex, { color: theme.textMuted }]}>{t('workout.columns.reps')}</Text>
        ) : null}
        {cols.time ? (
          <Text style={[styles.colLabel, styles.colFlex, { color: theme.textMuted }]}>{t('workout.columns.time')}</Text>
        ) : null}
      </View>

      {sets.map((s, i) => (
        <RoutineSetRow key={s.id} set={s} label={labels[i] ?? ''} cols={cols} unit={unit} />
      ))}

      <Pressable
        onPress={() => addRoutineSet(db, routineExercise.id)}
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
          { label: t('rest.option', { value: restLabel(currentRest ?? defaultRest) }), onPress: () => setRestOpen(true) },
          ...(isFirst ? [] : [{ label: t('workout.moveUp'), onPress: () => moveRoutineExercise(db, routineExercise.id, -1) }]),
          ...(isLast ? [] : [{ label: t('workout.moveDown'), onPress: () => moveRoutineExercise(db, routineExercise.id, 1) }]),
          ...(isFirst && isLast
            ? []
            : [
                {
                  label: t('workout.reorder'),
                  onPress: () => router.push({ pathname: '/reorder', params: { routineId: routineExercise.routineId } }),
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
            onPress: () => setRoutineExerciseRest(db, routineExercise.id, null),
          },
          ...REST_PRESETS.map((seconds) => ({
            label: restLabel(seconds),
            selected: currentRest === seconds,
            onPress: () => setRoutineExerciseRest(db, routineExercise.id, seconds),
          })),
        ]}
      />
    </View>
  );
});

interface RowProps {
  set: RoutineSet;
  label: string;
  cols: ReturnType<typeof columnsFor>;
  unit: WeightUnit;
}

function RoutineSetRow({ set, label, cols, unit }: RowProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const [menuOpen, setMenuOpen] = useState(false);

  const save = (patch: RoutineSetPatch) => {
    try {
      updateRoutineSet(db, set.id, patch);
      return true;
    } catch (e) {
      if (e instanceof RoutineSetValidationException) return false;
      throw e;
    }
  };
  const typeColor = (type: SetType) =>
    type === 'warmup' ? theme.warning : type === 'drop' ? theme.primary : type === 'failure' ? theme.danger : theme.text;

  return (
    <View style={styles.row}>
      <Pressable
        onPress={() => setMenuOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={t('workout.setOptions', { label })}
        style={[styles.labelCell, { backgroundColor: theme.surfaceAlt }]}
      >
        <Text style={[styles.labelText, { color: typeColor(set.setType) }]}>{label}</Text>
      </Pressable>
      {cols.weight ? (
        <NumericCell
          value={set.targetWeight == null ? null : roundForDisplay(fromKg(set.targetWeight, unit))}
          format={String}
          parse={parseWeightInput}
          onCommit={(v) => save({ targetWeight: v == null ? null : toKg(v, unit) })}
          keyboardType="decimal-pad"
          accessibilityLabel={unit}
          completed={false}
        />
      ) : null}
      {cols.reps ? (
        <NumericCell
          value={set.targetReps}
          format={String}
          parse={(s) => {
            const n = parseWeightInput(s);
            return n != null && Number.isInteger(n) ? n : null;
          }}
          onCommit={(v) => save({ targetReps: v })}
          keyboardType="number-pad"
          accessibilityLabel={t('workout.columns.reps')}
          completed={false}
        />
      ) : null}
      {cols.time ? (
        <NumericCell
          value={set.targetDurationSeconds}
          format={formatDuration}
          parse={parseDurationInput}
          onCommit={(v) => save({ targetDurationSeconds: v })}
          keyboardType="numbers-and-punctuation"
          accessibilityLabel={t('workout.columns.time')}
          completed={false}
        />
      ) : null}
      <ActionSheet
        visible={menuOpen}
        title={t('workout.setOptions', { label })}
        onClose={() => setMenuOpen(false)}
        options={[
          ...SET_TYPES.map((type) => ({
            label: t(`setTypes.${type}`),
            selected: type === set.setType,
            onPress: () => save({ setType: type }),
          })),
          { label: t('workout.deleteSet'), destructive: true, onPress: () => deleteRoutineSet(db, set.id) },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.lg, paddingVertical: spacing.md, gap: spacing.xs },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.lg, gap: spacing.md, marginBottom: spacing.xs },
  title: { fontSize: 17, fontWeight: '700' },
  rest: { fontSize: 13, marginTop: 2 },
  columns: { flexDirection: 'row', gap: spacing.sm, paddingHorizontal: spacing.md },
  colLabel: { fontSize: 12, fontWeight: '600', textAlign: 'center', textTransform: 'uppercase' },
  colSet: { width: 36 },
  colFlex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.md, paddingVertical: spacing.xs + 2 },
  labelCell: { width: 36, height: 34, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
  labelText: { fontSize: 15, fontWeight: '700' },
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
