import { Ionicons } from '@expo/vector-icons';
import { Redirect, router, Stack } from 'expo-router';
import { useKeepAwake } from 'expo-keep-awake';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput } from 'react-native';

import { Button } from '@/components/Button';
import { ElapsedTime } from '@/components/ElapsedTime';
import { EmptyState } from '@/components/EmptyState';
import { RestTimerBar } from '@/components/RestTimerBar';
import { WorkoutExerciseCard } from '@/components/WorkoutExerciseCard';
import { db } from '@/db/client';
import {
  cancelWorkout,
  countIncompleteSets,
  finishWorkout,
  renameWorkout,
  updateWorkoutNotes,
} from '@/db/repositories/workouts';
import { useActiveWorkout, useWorkoutDetail } from '@/hooks/useActiveWorkout';
import { useRestTimer } from '@/stores/restTimer';
import { useSettings } from '@/stores/settings';
import { radius, spacing, useTheme } from '@/theme';

export default function ActiveWorkoutScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  const unit = useSettings((s) => s.weightUnit);
  const active = useActiveWorkout();
  const detail = useWorkoutDetail(active?.id);
  // La pantalla no se apaga mientras registras la sesión.
  useKeepAwake();

  // Borradores de los campos de texto: se guardan al salir del campo.
  const [nameDraft, setNameDraft] = useState<string | null>(null);
  const [notesDraft, setNotesDraft] = useState<string | null>(null);
  // Al terminar/cancelar navegamos nosotros: evita que el Redirect compita.
  const [leaving, setLeaving] = useState(false);

  if (leaving) return null;
  if (!active) return <Redirect href="/" />;
  if (!detail) return null;
  const { workout, exercises } = detail;

  const doFinish = () => {
    const result = finishWorkout(db, workout.id);
    if (result.ok) {
      setLeaving(true);
      useRestTimer.getState().stop();
      router.replace({
        pathname: '/workout/summary/[id]',
        params: { id: workout.id, discarded: String(result.discardedSets) },
      });
    }
  };

  const confirmFinish = () => {
    const { completed, incomplete } = countIncompleteSets(db, workout.id);
    if (completed === 0) {
      Alert.alert(t('workout.noCompletedTitle'), t('workout.noCompletedMessage'), [
        { text: t('workout.keepGoing'), style: 'cancel' },
        { text: t('workout.cancelWorkout'), style: 'destructive', onPress: confirmCancel },
      ]);
      return;
    }
    const message = incomplete
      ? `${t('workout.finishMessage')}\n${t('workout.finishIncomplete', { count: incomplete })}`
      : t('workout.finishMessage');
    Alert.alert(t('workout.finishTitle'), message, [
      { text: t('workout.keepGoing'), style: 'cancel' },
      { text: t('workout.finish'), onPress: doFinish },
    ]);
  };

  const confirmCancel = () =>
    Alert.alert(t('workout.cancelTitle'), t('workout.cancelMessage'), [
      { text: t('workout.keepGoing'), style: 'cancel' },
      {
        text: t('workout.cancelConfirm'),
        style: 'destructive',
        onPress: () => {
          setLeaving(true);
          useRestTimer.getState().stop();
          cancelWorkout(db, workout.id);
          router.back();
        },
      },
    ]);

  return (
    <>
      <Stack.Screen
        options={{
          headerTitle: () => (
            <ElapsedTime startedAt={workout.startedAt} style={[styles.headerTime, { color: theme.text }]} />
          ),
          headerLeft: () => (
            <Pressable
              onPress={() => router.back()}
              accessibilityRole="button"
              accessibilityLabel={t('workout.minimize')}
              hitSlop={12}
            >
              <Ionicons name="chevron-down" size={26} color={theme.primary} />
            </Pressable>
          ),
          headerRight: () => (
            <Pressable
              onPress={confirmFinish}
              accessibilityRole="button"
              style={[styles.finish, { backgroundColor: theme.success }]}
            >
              <Text style={styles.finishText}>{t('workout.finish')}</Text>
            </Pressable>
          ),
        }}
      />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
        >
          <TextInput
            value={nameDraft ?? workout.name}
            onFocus={() => setNameDraft(workout.name)}
            onChangeText={setNameDraft}
            onBlur={() => {
              if (nameDraft != null) renameWorkout(db, workout.id, nameDraft);
              setNameDraft(null);
            }}
            placeholder={t('workout.namePlaceholder')}
            placeholderTextColor={theme.textMuted}
            style={[styles.name, { color: theme.text }]}
            accessibilityLabel={t('workout.namePlaceholder')}
            returnKeyType="done"
          />
          <TextInput
            value={notesDraft ?? workout.notes ?? ''}
            onFocus={() => setNotesDraft(workout.notes ?? '')}
            onChangeText={setNotesDraft}
            onBlur={() => {
              if (notesDraft != null) updateWorkoutNotes(db, workout.id, notesDraft);
              setNotesDraft(null);
            }}
            placeholder={t('workout.notesPlaceholder')}
            placeholderTextColor={theme.textMuted}
            style={[styles.notes, { color: theme.text, backgroundColor: theme.surfaceAlt }]}
            accessibilityLabel={t('workout.notesPlaceholder')}
            multiline
          />

          {exercises.length === 0 ? <EmptyState icon="barbell-outline" message={t('workout.empty')} /> : null}

          {exercises.map((item, i) => (
            <WorkoutExerciseCard
              key={item.workoutExercise.id}
              item={item}
              isFirst={i === 0}
              isLast={i === exercises.length - 1}
              unit={unit}
              workoutStartedAt={workout.startedAt}
            />
          ))}

          <Button
            title={t('workout.addExercises')}
            onPress={() => router.push({ pathname: '/exercise-picker', params: { workoutId: workout.id } })}
          />
          <Button title={t('workout.cancelWorkout')} onPress={confirmCancel} variant="danger" />
        </ScrollView>
        <RestTimerBar />
      </KeyboardAvoidingView>
    </>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.md, gap: spacing.md, paddingBottom: spacing.xl * 2 },
  headerTime: { fontSize: 17, fontWeight: '700' },
  finish: { paddingHorizontal: spacing.md, paddingVertical: spacing.xs + 2, borderRadius: radius.sm },
  finishText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  name: { fontSize: 22, fontWeight: '800', paddingHorizontal: spacing.xs },
  notes: { fontSize: 15, borderRadius: radius.md, padding: spacing.md, minHeight: 44 },
});
