import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { memo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Pressable, StyleSheet, Text, TextInput, View, type KeyboardTypeOptions } from 'react-native';

import { db } from '@/db/client';
import {
  SetValidationException,
  deleteSet,
  toggleSetCompleted,
  updateSet,
  type SetPatch,
} from '@/db/repositories/workouts';
import { SET_TYPES, type LogType, type SetType, type WorkoutSet } from '@/db/schema';
import { formatDuration, parseDurationInput } from '@/lib/duration';
import { formatSetCompact } from '@/lib/format';
import { resolveRestSeconds } from '@/lib/restTimer';
import { fromKg, parseWeightInput, roundForDisplay, toKg, type WeightUnit } from '@/lib/units';
import { useRestTimer } from '@/stores/restTimer';
import { useSettings } from '@/stores/settings';
import { radius, spacing, useTheme } from '@/theme';

import { ActionSheet } from './ActionSheet';
import { RpePicker } from './RpePicker';

export const PREVIOUS_COLUMN_WIDTH = 64;

/** Qué columnas muestra cada tipo de registro. */
export function columnsFor(logType: LogType) {
  return {
    weight: logType === 'weight_reps' || logType === 'weight_time',
    reps: logType === 'weight_reps' || logType === 'reps',
    time: logType === 'time' || logType === 'weight_time',
  };
}

interface Props {
  set: WorkoutSet;
  label: string;
  logType: LogType;
  unit: WeightUnit;
  /** Descanso propio del ejercicio en esta sesión (null = el por defecto). */
  restSeconds: number | null;
  /** false al editar sesiones pasadas: marcar una serie no arranca el descanso. */
  startRest?: boolean;
  /** Serie en la misma posición la última vez que hiciste el ejercicio. */
  previous?: PreviousSet | null;
}

export type PreviousSet = Pick<WorkoutSet, 'weight' | 'reps' | 'durationSeconds'>;

export const SetRow = memo(function SetRow({
  set,
  label,
  logType,
  unit,
  restSeconds,
  startRest = true,
  previous,
}: Props) {
  const theme = useTheme();
  const { t } = useTranslation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [rpeOpen, setRpeOpen] = useState(false);
  const cols = columnsFor(logType);

  const save = (patch: SetPatch) => {
    try {
      updateSet(db, set.id, patch);
      return true;
    } catch (e) {
      if (!(e instanceof SetValidationException)) throw e;
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return false;
    }
  };

  /** Copia de "Anterior" los campos vacíos (o todos, con `overwrite`). */
  const fillFromPrevious = (overwrite: boolean) => {
    if (!previous) return;
    const patch: SetPatch = {};
    if (cols.weight && previous.weight != null && (overwrite || set.weight == null)) patch.weight = previous.weight;
    if (cols.reps && previous.reps != null && (overwrite || set.reps == null)) patch.reps = previous.reps;
    if (cols.time && previous.durationSeconds != null && (overwrite || set.durationSeconds == null))
      patch.durationSeconds = previous.durationSeconds;
    if (Object.keys(patch).length) save(patch);
  };

  const toggle = () => {
    // Marcar con campos vacíos usa lo de la última vez (lo que se ve en gris).
    if (!set.completed) fillFromPrevious(false);
    const result = toggleSetCompleted(db, set.id);
    if (!result.ok) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      Alert.alert(cols.time ? t('workout.missingTime') : t('workout.missingReps'));
      return;
    }
    if (!result.completed) return;
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    if (!startRest) return;
    const rest = resolveRestSeconds(restSeconds, useSettings.getState().defaultRestSeconds);
    if (rest > 0) useRestTimer.getState().start(rest);
  };

  const typeLabel = (type: SetType) => t(`setTypes.${type}`);
  const previousText = previous ? formatSetCompact(previous, logType, unit) : '–';
  const completedBg = theme.success + '22'; // verde con transparencia

  return (
    <View style={[styles.row, set.completed && { backgroundColor: completedBg }]}>
      <Pressable
        onPress={() => setMenuOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={t('workout.setOptions', { label })}
        style={[styles.labelCell, { backgroundColor: theme.surfaceAlt }]}
        hitSlop={4}
      >
        <Text style={[styles.labelText, { color: labelColor(set.setType, theme) }]}>{label}</Text>
      </Pressable>

      <Pressable
        onPress={() => fillFromPrevious(true)}
        disabled={!previous || set.completed}
        accessibilityRole="button"
        accessibilityLabel={`${t('workout.columns.previous')}: ${previousText}`}
        style={styles.previousCell}
      >
        <Text style={[styles.previousText, { color: theme.textMuted }]} numberOfLines={1} adjustsFontSizeToFit>
          {previousText}
        </Text>
      </Pressable>

      {cols.weight ? (
        <NumericCell
          value={set.weight == null ? null : roundForDisplay(fromKg(set.weight, unit))}
          placeholder={previous?.weight != null ? String(roundForDisplay(fromKg(previous.weight, unit))) : undefined}
          format={String}
          parse={parseWeightInput}
          onCommit={(v) => save({ weight: v == null ? null : toKg(v, unit) })}
          keyboardType="decimal-pad"
          accessibilityLabel={unit}
          completed={set.completed}
        />
      ) : null}
      {cols.reps ? (
        <NumericCell
          value={set.reps}
          format={String}
          parse={(s) => {
            const n = parseWeightInput(s);
            return n != null && Number.isInteger(n) ? n : null;
          }}
          onCommit={(v) => save({ reps: v })}
          placeholder={previous?.reps != null ? String(previous.reps) : undefined}
          keyboardType="number-pad"
          accessibilityLabel={t('workout.columns.reps')}
          completed={set.completed}
        />
      ) : null}
      {cols.time ? (
        <NumericCell
          value={set.durationSeconds}
          format={formatDuration}
          parse={parseDurationInput}
          onCommit={(v) => save({ durationSeconds: v })}
          placeholder={previous?.durationSeconds != null ? formatDuration(previous.durationSeconds) : undefined}
          keyboardType="numbers-and-punctuation"
          accessibilityLabel={t('workout.columns.time')}
          completed={set.completed}
        />
      ) : null}

      <Pressable
        onPress={() => setRpeOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={t('workout.columns.rpe')}
        style={[styles.rpeCell, { backgroundColor: set.completed ? 'transparent' : theme.surfaceAlt }]}
      >
        <Text style={[styles.rpeText, { color: set.rpe == null ? theme.textMuted : theme.text }]}>
          {set.rpe ?? '–'}
        </Text>
      </Pressable>

      <Pressable
        onPress={toggle}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: set.completed }}
        accessibilityLabel={t('workout.completeSet')}
        style={[styles.check, { backgroundColor: set.completed ? theme.success : theme.surfaceAlt }]}
        hitSlop={4}
      >
        <Ionicons name="checkmark" size={20} color={set.completed ? '#fff' : theme.textMuted} />
      </Pressable>

      <ActionSheet
        visible={menuOpen}
        title={t('workout.setOptions', { label })}
        onClose={() => setMenuOpen(false)}
        options={[
          ...SET_TYPES.map((type) => ({
            label: typeLabel(type),
            selected: type === set.setType,
            onPress: () => save({ setType: type }),
          })),
          { label: t('workout.deleteSet'), destructive: true, onPress: () => deleteSet(db, set.id) },
        ]}
      />
      <RpePicker
        visible={rpeOpen}
        value={set.rpe}
        onSelect={(rpe) => save({ rpe })}
        onClose={() => setRpeOpen(false)}
      />
    </View>
  );
});

function labelColor(type: SetType, theme: ReturnType<typeof useTheme>) {
  if (type === 'warmup') return theme.warning;
  if (type === 'drop') return theme.primary;
  if (type === 'failure') return theme.danger;
  return theme.text;
}

interface NumericCellProps {
  value: number | null;
  format: (n: number) => string;
  parse: (text: string) => number | null;
  /** Devuelve false si el valor no es válido (se vuelve al anterior). */
  onCommit: (value: number | null) => boolean;
  keyboardType: KeyboardTypeOptions;
  accessibilityLabel: string;
  completed: boolean;
  /** Texto gris cuando está vacío (p. ej. el valor de la última vez). */
  placeholder?: string;
}

/**
 * Campo numérico que muestra el valor guardado y, mientras se edita, el texto
 * del usuario. Solo guarda al terminar de editar, y solo si el texto cambió
 * (así un peso en lb no "deriva" por redondeos al tocar y salir).
 */
export function NumericCell({
  value,
  format,
  parse,
  onCommit,
  keyboardType,
  accessibilityLabel,
  completed,
  placeholder = '–',
}: NumericCellProps) {
  const theme = useTheme();
  const shown = value == null ? '' : format(value);
  const [draft, setDraft] = useState<string | null>(null);

  const commit = () => {
    if (draft == null) return;
    const text = draft.trim();
    setDraft(null);
    if (text === shown) return;
    if (text === '') {
      onCommit(null);
      return;
    }
    const parsed = parse(text);
    if (parsed == null) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return;
    }
    onCommit(parsed);
  };

  return (
    <TextInput
      value={draft ?? shown}
      onFocus={() => setDraft(shown)}
      onChangeText={setDraft}
      onBlur={commit}
      keyboardType={keyboardType}
      returnKeyType="done"
      selectTextOnFocus
      accessibilityLabel={accessibilityLabel}
      placeholder={placeholder}
      placeholderTextColor={theme.textMuted}
      style={[
        styles.input,
        { color: theme.text, backgroundColor: completed ? 'transparent' : theme.surfaceAlt },
      ]}
    />
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
  },
  labelCell: { width: 36, height: 34, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
  labelText: { fontSize: 15, fontWeight: '700' },
  input: {
    flex: 1,
    height: 34,
    borderRadius: radius.sm,
    textAlign: 'center',
    fontSize: 16,
    fontWeight: '600',
    paddingVertical: 0,
    fontVariant: ['tabular-nums'],
  },
  previousCell: { width: PREVIOUS_COLUMN_WIDTH, height: 34, justifyContent: 'center' },
  previousText: { fontSize: 13, textAlign: 'center', fontVariant: ['tabular-nums'] },
  rpeCell: { width: 44, height: 34, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
  rpeText: { fontSize: 15, fontWeight: '600' },
  check: { width: 40, height: 34, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
});
