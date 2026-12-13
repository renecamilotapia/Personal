import { router } from 'expo-router';

import { ExerciseForm } from '@/components/ExerciseForm';
import { db } from '@/db/client';
import { createCustomExercise } from '@/db/repositories/exercises';

export default function NewExerciseScreen() {
  return (
    <ExerciseForm
      onSubmit={(input) => {
        const id = createCustomExercise(db, input);
        router.replace(`/exercise/${id}`);
      }}
      onCancel={() => router.back()}
    />
  );
}
