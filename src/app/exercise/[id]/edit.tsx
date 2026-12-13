import { router, useLocalSearchParams } from 'expo-router';

import { EmptyState } from '@/components/EmptyState';
import { ExerciseForm } from '@/components/ExerciseForm';
import { db } from '@/db/client';
import { getExercise, updateExercise } from '@/db/repositories/exercises';
import { useExerciseName } from '@/lib/exerciseName';
import { useTranslation } from 'react-i18next';

export default function EditExerciseScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const displayName = useExerciseName();
  // Lectura puntual: el formulario guarda su propio estado mientras se edita.
  const exercise = getExercise(db, id);

  if (!exercise) return <EmptyState icon="alert-circle-outline" message={t('exerciseDetail.notFound')} />;

  return (
    <ExerciseForm
      initial={exercise}
      notesOnly={!exercise.isCustom}
      lockedName={displayName(exercise)}
      onSubmit={(input) => {
        updateExercise(db, exercise.id, input);
        router.back();
      }}
      onCancel={() => router.back()}
    />
  );
}
