import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text } from 'react-native';

import {
  EQUIPMENT,
  LOG_TYPES,
  MUSCLE_GROUPS,
  type Equipment,
  type LogType,
  type MuscleGroup,
} from '@/db/schema';
import {
  EXERCISE_NAME_MAX_LENGTH,
  ExerciseValidationException,
  type ExerciseInput,
} from '@/db/repositories/exercises';
import { spacing, useTheme } from '@/theme';

import { Button } from './Button';
import { OptionGroup } from './OptionGroup';
import { TextField } from './TextField';

interface Props {
  initial?: Partial<ExerciseInput>;
  /** Ejercicio incluido: solo se pueden editar las notas. */
  notesOnly?: boolean;
  /** Nombre a mostrar cuando el campo no es editable. */
  lockedName?: string;
  /** Guarda; puede lanzar ExerciseValidationException. */
  onSubmit: (input: ExerciseInput) => void;
  onCancel: () => void;
}

export function ExerciseForm({ initial, notesOnly = false, lockedName, onSubmit, onCancel }: Props) {
  const { t } = useTranslation();
  const theme = useTheme();
  const [name, setName] = useState(initial?.name ?? '');
  const [muscleGroup, setMuscleGroup] = useState<MuscleGroup | null>(initial?.muscleGroup ?? null);
  const [equipment, setEquipment] = useState<Equipment | null>(initial?.equipment ?? null);
  const [logType, setLogType] = useState<LogType>(initial?.logType ?? 'weight_reps');
  const [notes, setNotes] = useState(initial?.notes ?? '');
  const [error, setError] = useState<string | null>(null);

  const submit = () => {
    if (!muscleGroup) return setError(t('exerciseForm.errors.invalidMuscleGroup'));
    if (!equipment) return setError(t('exerciseForm.errors.invalidEquipment'));
    try {
      onSubmit({ name, muscleGroup, equipment, logType, notes });
    } catch (e) {
      if (e instanceof ExerciseValidationException) setError(t(`exerciseForm.errors.${e.code}`));
      else {
        console.error(e);
        setError(t('exerciseForm.errors.unknown'));
      }
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {notesOnly ? (
          <>
            <Text style={[styles.lockedName, { color: theme.text }]}>{lockedName}</Text>
            <Text style={{ color: theme.textMuted }}>{t('exerciseDetail.builtinHint')}</Text>
          </>
        ) : (
          <>
            <TextField
              label={t('exerciseForm.name')}
              value={name}
              onChangeText={(v) => {
                setName(v);
                setError(null);
              }}
              placeholder={t('exerciseForm.namePlaceholder')}
              maxLength={EXERCISE_NAME_MAX_LENGTH}
              autoFocus={!initial?.name}
              returnKeyType="done"
            />
            <OptionGroup
              label={t('exerciseDetail.muscleGroup')}
              options={MUSCLE_GROUPS}
              value={muscleGroup}
              onChange={(v) => {
                setMuscleGroup(v);
                setError(null);
              }}
              getLabel={(v) => t(`muscleGroups.${v}`)}
            />
            <OptionGroup
              label={t('exerciseDetail.equipment')}
              options={EQUIPMENT}
              value={equipment}
              onChange={(v) => {
                setEquipment(v);
                setError(null);
              }}
              getLabel={(v) => t(`equipment.${v}`)}
            />
            <OptionGroup
              label={t('exerciseDetail.logType')}
              options={LOG_TYPES}
              value={logType}
              onChange={setLogType}
              getLabel={(v) => t(`logTypes.${v}`)}
            />
          </>
        )}

        <TextField
          label={`${t('common.notes')} (${t('common.optional').toLowerCase()})`}
          value={notes}
          onChangeText={setNotes}
          placeholder={t('exerciseForm.notesPlaceholder')}
          multiline
          style={styles.notes}
        />

        {error ? <Text style={[styles.error, { color: theme.danger }]}>{error}</Text> : null}

        <Button title={t('common.save')} onPress={submit} />
        <Button title={t('common.cancel')} onPress={onCancel} variant="secondary" />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.lg },
  lockedName: { fontSize: 20, fontWeight: '700' },
  notes: { minHeight: 90, textAlignVertical: 'top' },
  error: { fontSize: 14 },
});
