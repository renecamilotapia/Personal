import { and, asc, desc, eq, inArray, isNull, max, sql } from 'drizzle-orm';

import { newId } from '@/lib/id';

import {
  SET_TYPES,
  exercises,
  workoutExercises,
  workoutSets,
  workouts,
  type Exercise,
  type SetType,
  type Workout,
  type WorkoutExercise,
  type WorkoutSet,
} from '../schema';
import type { AppDb } from '../types';

/** Tablas que lee la sesión activa: la UI se suscribe a cambios en ellas. */
export const WORKOUT_TABLES = ['workouts', 'workout_exercises', 'workout_sets', 'exercises'] as const;

export const LIMITS = {
  maxWeightKg: 2000,
  maxReps: 999,
  maxDurationSeconds: 24 * 60 * 60,
  minRpe: 6,
  maxRpe: 10,
} as const;

export interface WorkoutExerciseDetail {
  workoutExercise: WorkoutExercise;
  exercise: Exercise;
  sets: WorkoutSet[];
}

export interface WorkoutDetail {
  workout: Workout;
  exercises: WorkoutExerciseDetail[];
}

export type SetPatch = Partial<Pick<WorkoutSet, 'weight' | 'reps' | 'durationSeconds' | 'rpe' | 'setType'>>;

export class SetValidationException extends Error {
  constructor(public readonly field: keyof SetPatch) {
    super(`Invalid value for ${field}`);
    this.name = 'SetValidationException';
  }
}

// ---------- Lecturas ----------

/** La sesión en curso (finished_at NULL). Solo puede haber una. */
export function getActiveWorkout(db: AppDb): Workout | undefined {
  return db
    .select()
    .from(workouts)
    .where(isNull(workouts.finishedAt))
    .orderBy(desc(workouts.startedAt))
    .limit(1)
    .get();
}

export function getWorkoutDetail(db: AppDb, workoutId: string): WorkoutDetail | null {
  const workout = db.select().from(workouts).where(eq(workouts.id, workoutId)).get();
  if (!workout) return null;

  const rows = db
    .select({ workoutExercise: workoutExercises, exercise: exercises })
    .from(workoutExercises)
    .innerJoin(exercises, eq(exercises.id, workoutExercises.exerciseId))
    .where(eq(workoutExercises.workoutId, workoutId))
    .orderBy(asc(workoutExercises.position))
    .all();

  const ids = rows.map((r) => r.workoutExercise.id);
  const sets = ids.length
    ? db
        .select()
        .from(workoutSets)
        .where(inArray(workoutSets.workoutExerciseId, ids))
        .orderBy(asc(workoutSets.position))
        .all()
    : [];

  const byExercise = new Map<string, WorkoutSet[]>(ids.map((id) => [id, []]));
  for (const s of sets) byExercise.get(s.workoutExerciseId)?.push(s);

  return {
    workout,
    exercises: rows.map((r) => ({ ...r, sets: byExercise.get(r.workoutExercise.id) ?? [] })),
  };
}

// ---------- Sesión ----------

/**
 * Empieza una sesión vacía. Si ya hay una en curso la devuelve en lugar de
 * crear otra: nunca hay dos sesiones activas a la vez.
 */
export function startEmptyWorkout(db: AppDb, name: string, now: number = Date.now()): string {
  const active = getActiveWorkout(db);
  if (active) return active.id;
  const id = newId();
  db.insert(workouts).values({ id, name: name.trim() || 'Workout', startedAt: now }).run();
  return id;
}

export function renameWorkout(db: AppDb, workoutId: string, name: string): void {
  const clean = name.trim();
  if (!clean) return; // un nombre vacío no se guarda; se conserva el anterior
  db.update(workouts).set({ name: clean }).where(eq(workouts.id, workoutId)).run();
}

export function updateWorkoutNotes(db: AppDb, workoutId: string, notes: string | null): void {
  db.update(workouts).set({ notes: notes?.trim() || null }).where(eq(workouts.id, workoutId)).run();
}

/** Borra la sesión y todo lo que cuelga de ella (ON DELETE CASCADE). */
export function cancelWorkout(db: AppDb, workoutId: string): void {
  db.delete(workouts).where(eq(workouts.id, workoutId)).run();
}

export type FinishResult = { ok: true; discardedSets: number } | { ok: false; reason: 'noCompletedSets' };

/** Cuántas series quedan sin marcar (para avisar antes de terminar). */
export function countIncompleteSets(db: AppDb, workoutId: string): { incomplete: number; completed: number } {
  const row = db
    .select({
      completed: sql<number>`coalesce(sum(case when ${workoutSets.completed} = 1 then 1 else 0 end), 0)`,
      total: sql<number>`count(${workoutSets.id})`,
    })
    .from(workoutSets)
    .innerJoin(workoutExercises, eq(workoutExercises.id, workoutSets.workoutExerciseId))
    .where(eq(workoutExercises.workoutId, workoutId))
    .get();
  const completed = Number(row?.completed ?? 0);
  return { completed, incomplete: Number(row?.total ?? 0) - completed };
}

/**
 * Termina la sesión: descarta las series sin completar y los ejercicios que
 * se queden sin series. Si no hay ninguna serie completada, no termina.
 */
export function finishWorkout(db: AppDb, workoutId: string, now: number = Date.now()): FinishResult {
  const { completed, incomplete } = countIncompleteSets(db, workoutId);
  if (completed === 0) return { ok: false, reason: 'noCompletedSets' };

  db.transaction((tx) => {
    const weIds = tx
      .select({ id: workoutExercises.id })
      .from(workoutExercises)
      .where(eq(workoutExercises.workoutId, workoutId))
      .all()
      .map((r) => r.id);

    tx.delete(workoutSets)
      .where(and(inArray(workoutSets.workoutExerciseId, weIds), eq(workoutSets.completed, false)))
      .run();

    for (const weId of weIds) {
      const left = tx.select({ id: workoutSets.id }).from(workoutSets).where(eq(workoutSets.workoutExerciseId, weId)).all();
      if (left.length === 0) tx.delete(workoutExercises).where(eq(workoutExercises.id, weId)).run();
      else renumberSets(tx as unknown as AppDb, weId);
    }
    renumberExercises(tx as unknown as AppDb, workoutId);

    tx.update(workouts).set({ finishedAt: now }).where(eq(workouts.id, workoutId)).run();
  });

  return { ok: true, discardedSets: incomplete };
}

// ---------- Ejercicios dentro de la sesión ----------

/** Añade ejercicios al final, cada uno con una serie vacía para empezar. */
export function addExercisesToWorkout(db: AppDb, workoutId: string, exerciseIds: readonly string[]): string[] {
  if (!exerciseIds.length) return [];
  const created: string[] = [];
  db.transaction((tx) => {
    const last = tx
      .select({ value: max(workoutExercises.position) })
      .from(workoutExercises)
      .where(eq(workoutExercises.workoutId, workoutId))
      .get();
    let position = (last?.value ?? -1) + 1;
    for (const exerciseId of exerciseIds) {
      const weId = newId();
      const restSeconds = lastRestSeconds(tx as unknown as AppDb, exerciseId);
      tx.insert(workoutExercises).values({ id: weId, workoutId, exerciseId, position: position++, restSeconds }).run();
      tx.insert(workoutSets).values({ id: newId(), workoutExerciseId: weId, position: 0 }).run();
      created.push(weId);
    }
  });
  return created;
}

/**
 * Descanso que se usó la última vez con este ejercicio (null = el por defecto).
 * Así, si pones 3 min a la sentadilla, la próxima sesión ya empieza con 3 min.
 */
function lastRestSeconds(db: AppDb, exerciseId: string): number | null {
  const row = db
    .select({ restSeconds: workoutExercises.restSeconds })
    .from(workoutExercises)
    .innerJoin(workouts, eq(workouts.id, workoutExercises.workoutId))
    .where(eq(workoutExercises.exerciseId, exerciseId))
    .orderBy(desc(workouts.startedAt), desc(workoutExercises.position))
    .limit(1)
    .get();
  return row?.restSeconds ?? null;
}

/** null = usar el descanso por defecto; 0 = sin descanso. */
export function setWorkoutExerciseRest(db: AppDb, workoutExerciseId: string, seconds: number | null): void {
  if (seconds != null && !(Number.isInteger(seconds) && seconds >= 0 && seconds <= 60 * 60)) {
    throw new Error(`Invalid rest: ${seconds}`);
  }
  db.update(workoutExercises).set({ restSeconds: seconds }).where(eq(workoutExercises.id, workoutExerciseId)).run();
}

export function removeWorkoutExercise(db: AppDb, workoutExerciseId: string): void {
  const we = db.select().from(workoutExercises).where(eq(workoutExercises.id, workoutExerciseId)).get();
  if (!we) return;
  db.transaction((tx) => {
    tx.delete(workoutExercises).where(eq(workoutExercises.id, workoutExerciseId)).run();
    renumberExercises(tx as unknown as AppDb, we.workoutId);
  });
}

/** Mueve un ejercicio una posición arriba (-1) o abajo (+1). */
export function moveWorkoutExercise(db: AppDb, workoutExerciseId: string, direction: -1 | 1): void {
  const we = db.select().from(workoutExercises).where(eq(workoutExercises.id, workoutExerciseId)).get();
  if (!we) return;
  const neighbour = db
    .select()
    .from(workoutExercises)
    .where(and(eq(workoutExercises.workoutId, we.workoutId), eq(workoutExercises.position, we.position + direction)))
    .get();
  if (!neighbour) return;
  db.transaction((tx) => {
    tx.update(workoutExercises).set({ position: neighbour.position }).where(eq(workoutExercises.id, we.id)).run();
    tx.update(workoutExercises).set({ position: we.position }).where(eq(workoutExercises.id, neighbour.id)).run();
  });
}

// ---------- Series ----------

/**
 * Añade una serie al final copiando peso, reps, tiempo y tipo de la anterior
 * (sin RPE y sin completar): así repetir series es un solo toque.
 */
export function addSet(db: AppDb, workoutExerciseId: string): string {
  const prev = db
    .select()
    .from(workoutSets)
    .where(eq(workoutSets.workoutExerciseId, workoutExerciseId))
    .orderBy(desc(workoutSets.position))
    .limit(1)
    .get();
  const id = newId();
  db.insert(workoutSets)
    .values({
      id,
      workoutExerciseId,
      position: prev ? prev.position + 1 : 0,
      setType: prev?.setType === 'warmup' ? 'normal' : (prev?.setType ?? 'normal'),
      weight: prev?.weight ?? null,
      reps: prev?.reps ?? null,
      durationSeconds: prev?.durationSeconds ?? null,
    })
    .run();
  return id;
}

export function validateSetPatch(patch: SetPatch): SetPatch {
  const { weight, reps, durationSeconds, rpe, setType } = patch;
  if (weight != null && !(Number.isFinite(weight) && weight >= 0 && weight <= LIMITS.maxWeightKg))
    throw new SetValidationException('weight');
  if (reps != null && !(Number.isInteger(reps) && reps >= 0 && reps <= LIMITS.maxReps))
    throw new SetValidationException('reps');
  if (
    durationSeconds != null &&
    !(Number.isInteger(durationSeconds) && durationSeconds >= 0 && durationSeconds <= LIMITS.maxDurationSeconds)
  )
    throw new SetValidationException('durationSeconds');
  if (rpe != null && !(rpe >= LIMITS.minRpe && rpe <= LIMITS.maxRpe && Number.isInteger(rpe * 2)))
    throw new SetValidationException('rpe');
  if (setType != null && !SET_TYPES.includes(setType)) throw new SetValidationException('setType');
  return patch;
}

export function updateSet(db: AppDb, setId: string, patch: SetPatch): void {
  validateSetPatch(patch);
  if (!Object.keys(patch).length) return;
  db.update(workoutSets).set(patch).where(eq(workoutSets.id, setId)).run();
}

export function setSetType(db: AppDb, setId: string, setType: SetType): void {
  updateSet(db, setId, { setType });
}

export type CompleteResult = { ok: true; completed: boolean } | { ok: false; reason: 'missingValues' };

/**
 * Marca o desmarca una serie. Para marcarla hace falta lo mínimo según el tipo
 * de registro: reps (o tiempo). El peso puede ser 0 o vacío (peso corporal).
 */
export function toggleSetCompleted(db: AppDb, setId: string, now: number = Date.now()): CompleteResult {
  const row = db
    .select({ set: workoutSets, logType: exercises.logType })
    .from(workoutSets)
    .innerJoin(workoutExercises, eq(workoutExercises.id, workoutSets.workoutExerciseId))
    .innerJoin(exercises, eq(exercises.id, workoutExercises.exerciseId))
    .where(eq(workoutSets.id, setId))
    .get();
  if (!row) throw new Error(`Set ${setId} not found`);

  if (row.set.completed) {
    db.update(workoutSets).set({ completed: false, completedAt: null }).where(eq(workoutSets.id, setId)).run();
    return { ok: true, completed: false };
  }

  const usesTime = row.logType === 'time' || row.logType === 'weight_time';
  const hasMain = usesTime ? (row.set.durationSeconds ?? 0) > 0 : (row.set.reps ?? 0) > 0;
  if (!hasMain) return { ok: false, reason: 'missingValues' };

  db.update(workoutSets).set({ completed: true, completedAt: now }).where(eq(workoutSets.id, setId)).run();
  return { ok: true, completed: true };
}

export function deleteSet(db: AppDb, setId: string): void {
  const set = db.select().from(workoutSets).where(eq(workoutSets.id, setId)).get();
  if (!set) return;
  db.transaction((tx) => {
    tx.delete(workoutSets).where(eq(workoutSets.id, setId)).run();
    renumberSets(tx as unknown as AppDb, set.workoutExerciseId);
  });
}

// ---------- Utilidades internas ----------

function renumberSets(db: AppDb, workoutExerciseId: string): void {
  const rows = db
    .select({ id: workoutSets.id, position: workoutSets.position })
    .from(workoutSets)
    .where(eq(workoutSets.workoutExerciseId, workoutExerciseId))
    .orderBy(asc(workoutSets.position))
    .all();
  rows.forEach((r, i) => {
    if (r.position !== i) db.update(workoutSets).set({ position: i }).where(eq(workoutSets.id, r.id)).run();
  });
}

function renumberExercises(db: AppDb, workoutId: string): void {
  const rows = db
    .select({ id: workoutExercises.id, position: workoutExercises.position })
    .from(workoutExercises)
    .where(eq(workoutExercises.workoutId, workoutId))
    .orderBy(asc(workoutExercises.position))
    .all();
  rows.forEach((r, i) => {
    if (r.position !== i) db.update(workoutExercises).set({ position: i }).where(eq(workoutExercises.id, r.id)).run();
  });
}

/** ¿`next` contiene exactamente los mismos ids que `current` (sin repetidos)? */
export function isPermutation(current: readonly string[], next: readonly string[]): boolean {
  if (current.length !== next.length) return false;
  const set = new Set(current);
  return new Set(next).size === next.length && next.every((id) => set.has(id));
}

/**
 * Deja los ejercicios de la sesión en el orden dado. Si la lista no coincide
 * con los ejercicios actuales (p. ej. alguien borró uno mientras tanto), no
 * cambia nada y devuelve false.
 */
export function reorderWorkoutExercises(db: AppDb, workoutId: string, orderedIds: readonly string[]): boolean {
  const current = db
    .select({ id: workoutExercises.id })
    .from(workoutExercises)
    .where(eq(workoutExercises.workoutId, workoutId))
    .all()
    .map((r) => r.id);
  if (!isPermutation(current, orderedIds)) return false;
  db.transaction((tx) => {
    orderedIds.forEach((id, position) => {
      tx.update(workoutExercises).set({ position }).where(eq(workoutExercises.id, id)).run();
    });
  });
  return true;
}
