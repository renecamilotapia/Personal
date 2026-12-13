import { router, Stack, useLocalSearchParams, usePreventRemove } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text } from 'react-native';

import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { RoutineExerciseCard } from '@/components/RoutineExerciseCard';
import { TextField } from '@/components/TextField';
import { db } from '@/db/client';
import {
  deleteRoutine,
  renameRoutine,
  restoreRoutine,
  snapshotRoutine,
  updateRoutineNotes,
} from '@/db/repositories/routines';
import { useRoutineDetail } from '@/hooks/useRoutines';
import { useSettings } from '@/stores/settings';
import { spacing, useTheme } from '@/theme';

/**
 * Editor de rutinas. Igual que al editar sesiones: los cambios se escriben al
 * momento y "Cancelar" restaura la copia inicial. Si la rutina es nueva
 * (?isNew=1), cancelar la borra.
 */
export default function EditRoutineScreen() {
  const { id, isNew } = useLocalSearchParams<{ id: string; isNew?: string }>();
  const { t } = useTranslation();
  const theme = useTheme();
  const unit = useSettings((s) => s.weightUnit);
  const detail = useRoutineDetail(id);
  const [snapshot] = useState(() => snapshotRoutine(db, id));
  const [leaving, setLeaving] = useState<null | 'back' | 'preview'>(null);
  const [nameDraft, setNameDraft] = useState<string | null>(null);
  const [notesDraft, setNotesDraft] = useState<string | null>(null);

  const discard = () => {
    if (isNew === '1') deleteRoutine(db, id);
    else if (snapshot) restoreRoutine(db, snapshot);
    setLeaving('back');
  };

  const confirmDiscard = () =>
    Alert.alert(t('history.discardTitle'), undefined, [
      { text: t('history.keepEditing'), style: 'cancel' },
      { text: t('history.discard'), style: 'destructive', onPress: discard },
    ]);

  const save = () => {
    if (nameDraft != null) renameRoutine(db, id, nameDraft);
    if (notesDraft != null) updateRoutineNotes(db, id, notesDraft);
    if (!detail?.exercises.length) {
      Alert.alert(t('routines.needsExercises'));
      return;
    }
    // Una rutina nueva se abre en su vista previa; una existente vuelve a ella.
    setLeaving(isNew === '1' ? 'preview' : 'back');
  };

  usePreventRemove(leaving == null, () => confirmDiscard());
  useEffect(() => {
    if (leaving === 'back') router.back();
    if (leaving === 'preview') router.replace(`/routine/${id}`);
  }, [leaving, id]);

  if (leaving === 'back' && isNew === '1') return null;
  if (!detail) return <EmptyState icon="alert-circle-outline" message={t('routines.notFound')} />;
  const { routine, exercises } = detail;

  return (
    <>
      <Stack.Screen
        options={{
          title: t('routines.editTitle'),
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
            value={nameDraft ?? routine.name}
            onFocus={() => setNameDraft(routine.name)}
            onChangeText={setNameDraft}
            onBlur={() => {
              if (nameDraft != null) renameRoutine(db, id, nameDraft);
              setNameDraft(null);
            }}
            placeholder={t('routines.namePlaceholder')}
            selectTextOnFocus={isNew === '1'}
          />
          <TextField
            label={`${t('common.notes')} (${t('common.optional').toLowerCase()})`}
            value={notesDraft ?? routine.notes ?? ''}
            onFocus={() => setNotesDraft(routine.notes ?? '')}
            onChangeText={setNotesDraft}
            onBlur={() => {
              if (notesDraft != null) updateRoutineNotes(db, id, notesDraft);
              setNotesDraft(null);
            }}
            placeholder={t('routines.notesPlaceholder')}
            multiline
          />

          {exercises.length === 0 ? <EmptyState icon="clipboard-outline" message={t('routines.empty')} /> : null}

          {exercises.map((item, i) => (
            <RoutineExerciseCard
              key={item.routineExercise.id}
              item={item}
              isFirst={i === 0}
              isLast={i === exercises.length - 1}
              unit={unit}
            />
          ))}

          <Button
            title={t('workout.addExercises')}
            onPress={() => router.push({ pathname: '/exercise-picker', params: { routineId: id } })}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.md, gap: spacing.lg, paddingBottom: spacing.xl * 2 },
});
