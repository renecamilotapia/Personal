import { router, useLocalSearchParams } from 'expo-router';

import { ExerciseForm } from '@/components/ExerciseForm';
import { db } from '@/db/client';
import { createCustomExercise } from '@/db/repositories/exercises';

/** ?name=… rellena el nombre (p. ej. desde una búsqueda sin resultados). */
export default function NewExerciseScreen() {
  const { name } = useLocalSearchParams<{ name?: string }>();
  return (
    <ExerciseForm
      initial={name ? { name } : undefined}
      onSubmit={(input) => {
        const id = createCustomExercise(db, input);
        router.replace(`/exercise/${id}`);
      }}
      onCancel={() => router.back()}
    />
  );
}
