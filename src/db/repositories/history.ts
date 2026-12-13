import { and, asc, desc, eq, inArray, isNotNull, sql } from 'drizzle-orm';

import {
  exercises,
  workoutExercises,
  workoutSets,
  workouts,
  type Exercise,
  type Workout,
  type WorkoutExercise,
  type WorkoutSet,
} from '../schema';
import type { AppDb } from '../types';

export const HISTORY_TABLES = ['workouts', 'workout_exercises', 'workout_sets', 'exercises'] as const;

export interface HistoryExerciseLine {
  exercise: Pick<Exercise, 'id' | 'name' | 'builtinKey' | 'logType'>;
  setCount: number;
  /** Mejor serie (más peso; a igual peso, más reps; o más tiempo). Sin calentamientos. */
  bestSet: Pick<WorkoutSet, 'weight' | 'reps' | 'durationSeconds' | 'rpe'> | null;
}

export interface HistoryItem {
  workout: Workout;
  volumeKg: number;
  setCount: number;
  exercises: HistoryExerciseLine[];
}

/** Volumen: Σ peso × reps de series completadas que no son calentamiento. */
const volumeExpr = sql<number>`coalesce(sum(case when ${workoutSets.completed} = 1 and ${workoutSets.setType} != 'warmup'
  then coalesce(${workoutSets.weight}, 0) * coalesce(${workoutSets.reps}, 0) else 0 end), 0)`;
const setCountExpr = sql<number>`coalesce(sum(case when ${workoutSets.completed} = 1 then 1 else 0 end), 0)`;

/** Sesiones terminadas, de la más reciente a la más antigua, con sus totales. */
export function listFinishedWorkouts(db: AppDb): HistoryItem[] {
  const totals = db
    .select({ workout: workouts, volumeKg: volumeExpr, setCount: setCountExpr })
    .from(workouts)
    .leftJoin(workoutExercises, eq(workoutExercises.workoutId, workouts.id))
    .leftJoin(workoutSets, eq(workoutSets.workoutExerciseId, workoutExercises.id))
    .where(isNotNull(workouts.finishedAt))
    .groupBy(workouts.id)
    .orderBy(desc(workouts.startedAt))
    .all();
  if (!totals.length) return [];

  const lines = exerciseLines(
    db,
    totals.map((t) => t.workout.id),
  );
  return totals.map((t) => ({
    workout: t.workout,
    volumeKg: Number(t.volumeKg),
    setCount: Number(t.setCount),
    exercises: lines.get(t.workout.id) ?? [],
  }));
}

function exerciseLines(db: AppDb, workoutIds: string[]): Map<string, HistoryExerciseLine[]> {
  const rows = db
    .select({
      workoutId: workoutExercises.workoutId,
      weId: workoutExercises.id,
      exercise: {
        id: exercises.id,
        name: exercises.name,
        builtinKey: exercises.builtinKey,
        logType: exercises.logType,
      },
      set: workoutSets,
    })
    .from(workoutExercises)
    .innerJoin(exercises, eq(exercises.id, workoutExercises.exerciseId))
    .leftJoin(workoutSets, and(eq(workoutSets.workoutExerciseId, workoutExercises.id), eq(workoutSets.completed, true)))
    .where(inArray(workoutExercises.workoutId, workoutIds))
    .orderBy(asc(workoutExercises.position), asc(workoutSets.position))
    .all();

  const byWe = new Map<string, { workoutId: string; line: HistoryExerciseLine }>();
  for (const r of rows) {
    let entry = byWe.get(r.weId);
    if (!entry) {
      entry = { workoutId: r.workoutId, line: { exercise: r.exercise, setCount: 0, bestSet: null } };
      byWe.set(r.weId, entry);
    }
    if (!r.set) continue;
    entry.line.setCount++;
    if (r.set.setType !== 'warmup' && isBetter(r.set, entry.line.bestSet)) entry.line.bestSet = r.set;
  }

  const result = new Map<string, HistoryExerciseLine[]>();
  for (const { workoutId, line } of byWe.values()) {
    const list = result.get(workoutId) ?? [];
    list.push(line);
    result.set(workoutId, list);
  }
  return result;
}

type Comparable = Pick<WorkoutSet, 'weight' | 'reps' | 'durationSeconds'>;
function isBetter(a: Comparable, b: Comparable | null): boolean {
  if (!b) return true;
  const key = (s: Comparable) => [s.weight ?? 0, s.reps ?? 0, s.durationSeconds ?? 0];
  const [ka, kb] = [key(a), key(b)];
  for (let i = 0; i < ka.length; i++) if (ka[i] !== kb[i]) return ka[i]! > kb[i]!;
  return false;
}

/** Borra una sesión terminada con todo su contenido. */
export function deleteWorkout(db: AppDb, workoutId: string): void {
  db.delete(workouts).where(eq(workouts.id, workoutId)).run();
}

// ---------- Edición de sesiones pasadas ----------

export interface WorkoutSnapshot {
  workout: Workout;
  workoutExercises: WorkoutExercise[];
  sets: WorkoutSet[];
}

/** Copia completa de una sesión, para poder deshacer una edición. */
export function snapshotWorkout(db: AppDb, workoutId: string): WorkoutSnapshot | null {
  const workout = db.select().from(workouts).where(eq(workouts.id, workoutId)).get();
  if (!workout) return null;
  const wes = db.select().from(workoutExercises).where(eq(workoutExercises.workoutId, workoutId)).all();
  const sets = wes.length
    ? db
        .select()
        .from(workoutSets)
        .where(
          inArray(
            workoutSets.workoutExerciseId,
            wes.map((w) => w.id),
          ),
        )
        .all()
    : [];
  return { workout, workoutExercises: wes, sets };
}

/** Deja la sesión exactamente como estaba en la copia (descarta la edición). */
export function restoreWorkout(db: AppDb, snapshot: WorkoutSnapshot): void {
  db.transaction((tx) => {
    tx.delete(workouts).where(eq(workouts.id, snapshot.workout.id)).run();
    tx.insert(workouts).values(snapshot.workout).run();
    if (snapshot.workoutExercises.length) tx.insert(workoutExercises).values(snapshot.workoutExercises).run();
    if (snapshot.sets.length) tx.insert(workoutSets).values(snapshot.sets).run();
  });
}

export type SaveEditResult = { ok: true; discardedSets: number } | { ok: false; reason: 'noCompletedSets' };

/**
 * Al guardar una edición: se descartan series sin completar y ejercicios
 * vacíos (igual que al terminar). Si no queda nada completado, no guarda.
 */
export function finalizeEditedWorkout(db: AppDb, workoutId: string): SaveEditResult {
  const wes = db
    .select({ id: workoutExercises.id })
    .from(workoutExercises)
    .where(eq(workoutExercises.workoutId, workoutId))
    .all()
    .map((r) => r.id);
  const sets = wes.length
    ? db
        .select({ id: workoutSets.id, completed: workoutSets.completed })
        .from(workoutSets)
        .where(inArray(workoutSets.workoutExerciseId, wes))
        .all()
    : [];
  const completed = sets.filter((s) => s.completed).length;
  if (completed === 0) return { ok: false, reason: 'noCompletedSets' };

  db.transaction((tx) => {
    tx.delete(workoutSets)
      .where(and(inArray(workoutSets.workoutExerciseId, wes), eq(workoutSets.completed, false)))
      .run();
    // Ejercicios sin series: fuera.
    tx.run(sql`delete from ${workoutExercises} where ${workoutExercises.workoutId} = ${workoutId}
      and not exists (select 1 from ${workoutSets} where ${workoutSets.workoutExerciseId} = ${workoutExercises.id})`);
    // Posiciones consecutivas.
    tx.select({ id: workoutExercises.id })
      .from(workoutExercises)
      .where(eq(workoutExercises.workoutId, workoutId))
      .orderBy(asc(workoutExercises.position))
      .all()
      .forEach((r, i) => tx.update(workoutExercises).set({ position: i }).where(eq(workoutExercises.id, r.id)).run());
    for (const weId of wes) {
      tx.select({ id: workoutSets.id })
        .from(workoutSets)
        .where(eq(workoutSets.workoutExerciseId, weId))
        .orderBy(asc(workoutSets.position))
        .all()
        .forEach((r, i) => tx.update(workoutSets).set({ position: i }).where(eq(workoutSets.id, r.id)).run());
    }
  });
  return { ok: true, discardedSets: sets.length - completed };
}

export class WorkoutTimesException extends Error {
  constructor() {
    super('The end must be after the start');
    this.name = 'WorkoutTimesException';
  }
}

/** Cambia inicio y duración de una sesión terminada. */
export function updateWorkoutTimes(db: AppDb, workoutId: string, startedAt: number, durationSeconds: number): void {
  if (!(Number.isFinite(startedAt) && Number.isInteger(durationSeconds) && durationSeconds > 0)) {
    throw new WorkoutTimesException();
  }
  db.update(workouts)
    .set({ startedAt, finishedAt: startedAt + durationSeconds * 1000 })
    .where(eq(workouts.id, workoutId))
    .run();
}
