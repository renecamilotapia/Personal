import { router, Stack, useLocalSearchParams, usePreventRemove } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text } from 'react-native';

import { Button } from '@/components/Button';
import { DateTimeField } from '@/components/DateTimeField';
import { EmptyState } from '@/components/EmptyState';
import { TextField } from '@/components/TextField';
import { WorkoutExerciseCard } from '@/components/WorkoutExerciseCard';
import { db } from '@/db/client';
import {
  finalizeEditedWorkout,
  restoreWorkout,
  snapshotWorkout,
  updateWorkoutTimes,
} from '@/db/repositories/history';
import { renameWorkout, updateWorkoutNotes } from '@/db/repositories/workouts';
import { useWorkoutDetail } from '@/hooks/useActiveWorkout';
import { useSettings } from '@/stores/settings';
import { spacing, useTheme } from '@/theme';

/**
 * Edición de una sesión terminada. Los cambios se escriben al momento (igual
 * que en la sesión activa) y al entrar se guarda una copia: "Cancelar"
 * restaura la copia, "Guardar" limpia series sin completar.
 */
export default function EditWorkoutScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const theme = useTheme();
  const unit = useSettings((s) => s.weightUnit);
  const detail = useWorkoutDetail(id);
  const [snapshot] = useState(() => snapshotWorkout(db, id));
  // true al salir a propósito (guardar/descartar): deja de bloquear la salida.
  const [leaving, setLeaving] = useState(false);

  const [nameDraft, setNameDraft] = useState<string | null>(null);
  const [notesDraft, setNotesDraft] = useState<string | null>(null);
  const [durationDraft, setDurationDraft] = useState<string | null>(null);
  const [durationError, setDurationError] = useState<string | null>(null);

  const discard = () => {
    if (snapshot) restoreWorkout(db, snapshot);
    setLeaving(true);
  };

  const confirmDiscard = () =>
    Alert.alert(t('history.discardTitle'), t('history.discardMessage'), [
      { text: t('history.keepEditing'), style: 'cancel' },
      { text: t('history.discard'), style: 'destructive', onPress: discard },
    ]);

  const save = () => {
    const result = finalizeEditedWorkout(db, id);
    if (!result.ok) {
      Alert.alert(t('workout.noCompletedTitle'), t('history.noCompletedMessage'));
      return;
    }
    setLeaving(true);
  };

  // Atrás de Android o gesto: mismo diálogo que "Cancelar".
  usePreventRemove(!leaving, () => confirmDiscard());
  // Se navega cuando ya no hay bloqueo (tras el render con leaving = true).
  useEffect(() => {
    if (leaving) router.back();
  }, [leaving]);

  if (!detail || !snapshot) return <EmptyState icon="alert-circle-outline" message={t('history.notFound')} />;
  const { workout, exercises } = detail;
  const durationSeconds = Math.max(60, Math.round(((workout.finishedAt ?? workout.startedAt) - workout.startedAt) / 1000));
  const durationMinutes = String(Math.round(durationSeconds / 60));

  const commitDuration = () => {
    if (durationDraft == null) return;
    const minutes = Number(durationDraft.trim().replace(',', '.'));
    setDurationDraft(null);
    if (!(Number.isFinite(minutes) && minutes > 0 && minutes <= 24 * 60)) {
      setDurationError(t('history.invalidDuration'));
      return;
    }
    setDurationError(null);
    updateWorkoutTimes(db, workout.id, workout.startedAt, Math.round(minutes * 60));
  };

  return (
    <>
      <Stack.Screen
        options={{
          title: t('history.editTitle'),
          headerLeft: () => (
            <Pressable onPress={confirmDiscard} accessibilityRole="button" hitSlop={12}>
              <Text style={{ color: theme.primary, fontSize: 17 }}>{t('common.cancel')}</Text>
            </Pressable>
          ),
          headerRight: () => (
            <Pressable onPress={save} accessibilityRole="button" hitSlop={12}>
              <Text style={{ color: theme.primary, fontSize: 17, fontWeight: '700' }}>{t('common.save')}</Text>
            </Pressable>
          ),
        }}
      />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <TextField
            label={t('exerciseForm.name')}
            value={nameDraft ?? workout.name}
            onFocus={() => setNameDraft(workout.name)}
            onChangeText={setNameDraft}
            onBlur={() => {
              if (nameDraft != null) renameWorkout(db, workout.id, nameDraft);
              setNameDraft(null);
            }}
          />
          <DateTimeField
            label={t('history.start')}
            value={workout.startedAt}
            maximumDate={new Date()}
            onChange={(ts) => updateWorkoutTimes(db, workout.id, ts, durationSeconds)}
          />
          <TextField
            label={t('history.durationMinutes')}
            value={durationDraft ?? durationMinutes}
            onFocus={() => setDurationDraft(durationMinutes)}
            onChangeText={setDurationDraft}
            onBlur={commitDuration}
            keyboardType="number-pad"
            error={durationError}
          />
          <TextField
            label={t('common.notes')}
            value={notesDraft ?? workout.notes ?? ''}
            onFocus={() => setNotesDraft(workout.notes ?? '')}
            onChangeText={setNotesDraft}
            onBlur={() => {
              if (notesDraft != null) updateWorkoutNotes(db, workout.id, notesDraft);
              setNotesDraft(null);
            }}
            placeholder={t('workout.notesPlaceholder')}
            multiline
          />

          {exercises.map((item, i) => (
            <WorkoutExerciseCard
              key={item.workoutExercise.id}
              item={item}
              isFirst={i === 0}
              isLast={i === exercises.length - 1}
              unit={unit}
              workoutStartedAt={workout.startedAt}
              mode="edit"
            />
          ))}

          <Button
            title={t('workout.addExercises')}
            onPress={() => router.push({ pathname: '/exercise-picker', params: { workoutId: workout.id } })}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.md, gap: spacing.lg, paddingBottom: spacing.xl * 2 },
});
