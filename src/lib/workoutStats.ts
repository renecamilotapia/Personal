import type { SetType, WorkoutSet } from '@/db/schema';

type StatSet = Pick<WorkoutSet, 'weight' | 'reps' | 'completed' | 'setType'>;

/**
 * Volumen = Σ peso × reps de las series completadas. Las de calentamiento no
 * cuentan (mismo criterio que usarán los récords).
 */
export function setVolume(set: StatSet): number {
  if (!set.completed || set.setType === 'warmup') return 0;
  return (set.weight ?? 0) * (set.reps ?? 0);
}

export interface WorkoutSummary {
  durationSeconds: number;
  volumeKg: number;
  completedSets: number;
  exerciseCount: number;
}

export function summarizeWorkout(
  workout: { startedAt: number; finishedAt: number | null },
  exercises: readonly { sets: readonly StatSet[] }[],
  now: number = Date.now(),
): WorkoutSummary {
  let volumeKg = 0;
  let completedSets = 0;
  let exerciseCount = 0;
  for (const ex of exercises) {
    const done = ex.sets.filter((s) => s.completed);
    if (done.length) exerciseCount++;
    completedSets += done.length;
    for (const s of done) volumeKg += setVolume(s);
  }
  const end = workout.finishedAt ?? now;
  return {
    durationSeconds: Math.max(0, Math.round((end - workout.startedAt) / 1000)),
    volumeKg,
    completedSets,
    exerciseCount,
  };
}

/**
 * Etiqueta de cada serie: los calentamientos son "W" y no cuentan para la
 * numeración; drop sets "D" y al fallo "F" sí cuentan.
 *   [warmup, warmup, normal, normal, drop] → ["W", "W", "1", "2", "D"]
 */
export function setLabels(sets: readonly { setType: SetType }[]): string[] {
  let n = 0;
  return sets.map((s) => {
    if (s.setType === 'warmup') return 'W';
    n++;
    if (s.setType === 'drop') return 'D';
    if (s.setType === 'failure') return 'F';
    return String(n);
  });
}

/** RPE disponibles: 6, 6.5, … 10. */
export const RPE_VALUES: readonly number[] = Array.from({ length: 9 }, (_, i) => 6 + i * 0.5);

/** Franja del día para el nombre por defecto de la sesión. */
export function timeOfDay(date: Date): 'morning' | 'afternoon' | 'evening' {
  const h = date.getHours();
  if (h >= 5 && h < 12) return 'morning';
  if (h >= 12 && h < 19) return 'afternoon';
  return 'evening';
}
