import { db } from '@/db/client';
import { useLiveData } from '@/db/live';
import { WORKOUT_TABLES, getActiveWorkout, getWorkoutDetail } from '@/db/repositories/workouts';

/** La sesión en curso, o undefined. Se actualiza sola. */
export function useActiveWorkout() {
  return useLiveData(() => getActiveWorkout(db), ['workouts']);
}

/** Sesión con ejercicios y series. Se actualiza con cada cambio. */
export function useWorkoutDetail(workoutId: string | undefined) {
  return useLiveData(() => (workoutId ? getWorkoutDetail(db, workoutId) : null), WORKOUT_TABLES, workoutId);
}
