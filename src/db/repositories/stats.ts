import { and, asc, desc, eq, inArray, isNotNull, lte, ne } from 'drizzle-orm';

import {
  computeRecords,
  newRecordsIn,
  relevantRecordKinds,
  type ExerciseRecords,
  type RecordKind,
  type RecordValue,
  type SessionInput,
} from '@/lib/records';
import { compareSessions, type MetricComparison } from '@/lib/progress';

import {
  exercises,
  workoutExercises,
  workoutSets,
  workouts,
  type Exercise,
  type LogType,
  type WorkoutSet,
} from '../schema';
import type { AppDb } from '../types';

export const STATS_TABLES = ['workouts', 'workout_exercises', 'workout_sets', 'exercises'] as const;

export interface ExerciseSession {
  workoutId: string;
  workoutName: string;
  startedAt: number;
  /** Series completadas de este ejercicio en esa sesión, en orden. */
  sets: WorkoutSet[];
}

interface SessionQuery {
  /** Solo sesiones que empezaron hasta este momento (incluido). */
  until?: number;
  /** Excluir esta sesión. */
  excludeWorkoutId?: string;
  limit?: number;
}

/**
 * Sesiones terminadas en las que aparece el ejercicio, de la más reciente a la
 * más antigua, con sus series completadas.
 */
export function getExerciseSessions(db: AppDb, exerciseId: string, q: SessionQuery = {}): ExerciseSession[] {
  const conditions = [eq(workoutExercises.exerciseId, exerciseId), isNotNull(workouts.finishedAt)];
  if (q.until != null) conditions.push(lte(workouts.startedAt, q.until));
  if (q.excludeWorkoutId) conditions.push(ne(workouts.id, q.excludeWorkoutId));

  const wos = db
    .selectDistinct({ id: workouts.id, name: workouts.name, startedAt: workouts.startedAt })
    .from(workoutExercises)
    .innerJoin(workouts, eq(workouts.id, workoutExercises.workoutId))
    .where(and(...conditions))
    .orderBy(desc(workouts.startedAt))
    .limit(q.limit ?? -1)
    .all();
  if (!wos.length) return [];

  const rows = db
    .select({ workoutId: workoutExercises.workoutId, set: workoutSets })
    .from(workoutSets)
    .innerJoin(workoutExercises, eq(workoutExercises.id, workoutSets.workoutExerciseId))
    .where(
      and(
        eq(workoutExercises.exerciseId, exerciseId),
        eq(workoutSets.completed, true),
        inArray(
          workoutExercises.workoutId,
          wos.map((w) => w.id),
        ),
      ),
    )
    .orderBy(asc(workoutExercises.position), asc(workoutSets.position))
    .all();

  const byWorkout = new Map<string, WorkoutSet[]>(wos.map((w) => [w.id, []]));
  for (const r of rows) byWorkout.get(r.workoutId)?.push(r.set);
  return wos.map((w) => ({ workoutId: w.id, workoutName: w.name, startedAt: w.startedAt, sets: byWorkout.get(w.id) ?? [] }));
}

/**
 * Series de la última vez que hiciste el ejercicio antes de `before`
 * (columna "Anterior"). [] si nunca lo hiciste.
 */
export function getPreviousSets(db: AppDb, exerciseId: string, before: number, excludeWorkoutId: string): WorkoutSet[] {
  const [last] = getExerciseSessions(db, exerciseId, { until: before, excludeWorkoutId, limit: 1 });
  return last?.sets ?? [];
}

function toInputs(sessions: ExerciseSession[]): SessionInput[] {
  return sessions.map((s) => ({ workoutId: s.workoutId, startedAt: s.startedAt, sets: s.sets }));
}

export function getExerciseRecords(db: AppDb, exerciseId: string): ExerciseRecords {
  return computeRecords(toInputs(getExerciseSessions(db, exerciseId)));
}

export interface WorkoutRecord {
  exercise: Exercise;
  kind: RecordKind;
  record: RecordValue;
}

/** Récords batidos en una sesión, comparando con todo lo anterior a ella. */
export function getWorkoutRecords(db: AppDb, workoutId: string): WorkoutRecord[] {
  const workout = db.select().from(workouts).where(eq(workouts.id, workoutId)).get();
  if (!workout?.finishedAt) return [];
  const exs = db
    .selectDistinct({ exercise: exercises, position: workoutExercises.position })
    .from(workoutExercises)
    .innerJoin(exercises, eq(exercises.id, workoutExercises.exerciseId))
    .where(eq(workoutExercises.workoutId, workoutId))
    .orderBy(asc(workoutExercises.position))
    .all();

  const seen = new Set<string>();
  const result: WorkoutRecord[] = [];
  for (const { exercise } of exs) {
    if (seen.has(exercise.id)) continue;
    seen.add(exercise.id);
    const sessions = toInputs(getExerciseSessions(db, exercise.id, { until: workout.startedAt }));
    for (const r of newRecordsIn(sessions, workoutId, relevantRecordKinds(exercise.logType))) {
      result.push({ exercise, ...r });
    }
  }
  return result;
}

export interface ExerciseComparison extends MetricComparison {
  previousWorkoutId: string;
  previousStartedAt: number;
}

/**
 * Para cada ejercicio de la sesión, cómo fue respecto a la última vez que lo
 * hiciste antes (por exerciseId). Sin entrada si no hay vez anterior o no hay
 * nada comparable.
 */
export function getWorkoutComparisons(db: AppDb, workoutId: string): Map<string, ExerciseComparison> {
  const result = new Map<string, ExerciseComparison>();
  const workout = db.select().from(workouts).where(eq(workouts.id, workoutId)).get();
  if (!workout) return result;
  const rows = db
    .select({ exerciseId: workoutExercises.exerciseId, logType: exercises.logType, set: workoutSets })
    .from(workoutSets)
    .innerJoin(workoutExercises, eq(workoutExercises.id, workoutSets.workoutExerciseId))
    .innerJoin(exercises, eq(exercises.id, workoutExercises.exerciseId))
    .where(and(eq(workoutExercises.workoutId, workoutId), eq(workoutSets.completed, true)))
    .all();
  const byExercise = new Map<string, { logType: LogType; sets: WorkoutSet[] }>();
  for (const r of rows) {
    const entry = byExercise.get(r.exerciseId) ?? { logType: r.logType, sets: [] };
    entry.sets.push(r.set);
    byExercise.set(r.exerciseId, entry);
  }
  for (const [exerciseId, { logType, sets }] of byExercise) {
    const [prev] = getExerciseSessions(db, exerciseId, {
      until: workout.startedAt,
      excludeWorkoutId: workoutId,
      limit: 1,
    });
    if (!prev) continue;
    const cmp = compareSessions(logType, sets, prev.sets);
    if (cmp) result.set(exerciseId, { ...cmp, previousWorkoutId: prev.workoutId, previousStartedAt: prev.startedAt });
  }
  return result;
}
