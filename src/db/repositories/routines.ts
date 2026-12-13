import { and, asc, desc, eq, inArray, max, sql } from 'drizzle-orm';

import { newId } from '@/lib/id';

import {
  SET_TYPES,
  exercises,
  routineExercises,
  routineSets,
  routines,
  workoutExercises,
  workoutSets,
  workouts,
  type Exercise,
  type Routine,
  type RoutineExercise,
  type RoutineSet,
} from '../schema';
import type { AppDb } from '../types';
import { getActiveWorkout, isPermutation, LIMITS } from './workouts';

export const ROUTINE_TABLES = ['routines', 'routine_exercises', 'routine_sets', 'exercises'] as const;
export const ROUTINE_NAME_MAX_LENGTH = 80;

export interface RoutineExerciseDetail {
  routineExercise: RoutineExercise;
  exercise: Exercise;
  sets: RoutineSet[];
}

export interface RoutineDetail {
  routine: Routine;
  exercises: RoutineExerciseDetail[];
}

export type RoutineSetPatch = Partial<
  Pick<RoutineSet, 'targetWeight' | 'targetReps' | 'targetDurationSeconds' | 'setType'>
>;

// ---------- Lecturas ----------

export function getRoutineDetail(db: AppDb, routineId: string): RoutineDetail | null {
  const routine = db.select().from(routines).where(eq(routines.id, routineId)).get();
  if (!routine) return null;
  const rows = db
    .select({ routineExercise: routineExercises, exercise: exercises })
    .from(routineExercises)
    .innerJoin(exercises, eq(exercises.id, routineExercises.exerciseId))
    .where(eq(routineExercises.routineId, routineId))
    .orderBy(asc(routineExercises.position))
    .all();
  const ids = rows.map((r) => r.routineExercise.id);
  const sets = ids.length
    ? db
        .select()
        .from(routineSets)
        .where(inArray(routineSets.routineExerciseId, ids))
        .orderBy(asc(routineSets.position))
        .all()
    : [];
  const bySet = new Map<string, RoutineSet[]>(ids.map((id) => [id, []]));
  for (const s of sets) bySet.get(s.routineExerciseId)?.push(s);
  return { routine, exercises: rows.map((r) => ({ ...r, sets: bySet.get(r.routineExercise.id) ?? [] })) };
}

/** Todas las rutinas con sus ejercicios (para la lista de la pestaña Entrenar). */
export function listRoutines(db: AppDb): RoutineDetail[] {
  const all = db.select({ id: routines.id }).from(routines).orderBy(asc(routines.sortOrder), asc(routines.createdAt)).all();
  return all.map((r) => getRoutineDetail(db, r.id)).filter((r): r is RoutineDetail => r != null);
}

// ---------- Rutina ----------

function cleanName(name: string): string {
  return name.trim().replace(/\s+/g, ' ').slice(0, ROUTINE_NAME_MAX_LENGTH);
}

export function createRoutine(db: AppDb, name: string): string {
  const id = newId();
  const last = db.select({ value: max(routines.sortOrder) }).from(routines).get();
  db.insert(routines)
    .values({ id, name: cleanName(name) || 'Routine', sortOrder: (last?.value ?? -1) + 1 })
    .run();
  return id;
}

export function renameRoutine(db: AppDb, routineId: string, name: string): void {
  const clean = cleanName(name);
  if (!clean) return;
  db.update(routines)
    .set({ name: clean, updatedAt: sql`(unixepoch('subsec') * 1000)` })
    .where(eq(routines.id, routineId))
    .run();
}

export function updateRoutineNotes(db: AppDb, routineId: string, notes: string | null): void {
  db.update(routines).set({ notes: notes?.trim() || null }).where(eq(routines.id, routineId)).run();
}

/** Las sesiones hechas con esta rutina se conservan (routine_id pasa a NULL). */
export function deleteRoutine(db: AppDb, routineId: string): void {
  db.delete(routines).where(eq(routines.id, routineId)).run();
}

// ---------- Ejercicios de la rutina ----------

export function addExercisesToRoutine(db: AppDb, routineId: string, exerciseIds: readonly string[]): string[] {
  const created: string[] = [];
  if (!exerciseIds.length) return created;
  db.transaction((tx) => {
    const last = tx
      .select({ value: max(routineExercises.position) })
      .from(routineExercises)
      .where(eq(routineExercises.routineId, routineId))
      .get();
    let position = (last?.value ?? -1) + 1;
    for (const exerciseId of exerciseIds) {
      const reId = newId();
      tx.insert(routineExercises).values({ id: reId, routineId, exerciseId, position: position++ }).run();
      tx.insert(routineSets).values({ id: newId(), routineExerciseId: reId, position: 0 }).run();
      created.push(reId);
    }
  });
  return created;
}

export function removeRoutineExercise(db: AppDb, routineExerciseId: string): void {
  const re = db.select().from(routineExercises).where(eq(routineExercises.id, routineExerciseId)).get();
  if (!re) return;
  db.transaction((tx) => {
    tx.delete(routineExercises).where(eq(routineExercises.id, routineExerciseId)).run();
    renumber(tx as unknown as AppDb, 'exercises', re.routineId);
  });
}

export function moveRoutineExercise(db: AppDb, routineExerciseId: string, direction: -1 | 1): void {
  const re = db.select().from(routineExercises).where(eq(routineExercises.id, routineExerciseId)).get();
  if (!re) return;
  const other = db
    .select()
    .from(routineExercises)
    .where(and(eq(routineExercises.routineId, re.routineId), eq(routineExercises.position, re.position + direction)))
    .get();
  if (!other) return;
  db.transaction((tx) => {
    tx.update(routineExercises).set({ position: other.position }).where(eq(routineExercises.id, re.id)).run();
    tx.update(routineExercises).set({ position: re.position }).where(eq(routineExercises.id, other.id)).run();
  });
}

/** null = descanso por defecto; 0 = sin descanso. */
export function setRoutineExerciseRest(db: AppDb, routineExerciseId: string, seconds: number | null): void {
  if (seconds != null && !(Number.isInteger(seconds) && seconds >= 0 && seconds <= 3600)) {
    throw new Error(`Invalid rest: ${seconds}`);
  }
  db.update(routineExercises).set({ restSeconds: seconds }).where(eq(routineExercises.id, routineExerciseId)).run();
}

// ---------- Series objetivo ----------

/** Nueva serie al final, copiando objetivo y tipo de la anterior. */
export function addRoutineSet(db: AppDb, routineExerciseId: string): string {
  const prev = db
    .select()
    .from(routineSets)
    .where(eq(routineSets.routineExerciseId, routineExerciseId))
    .orderBy(desc(routineSets.position))
    .limit(1)
    .get();
  const id = newId();
  db.insert(routineSets)
    .values({
      id,
      routineExerciseId,
      position: prev ? prev.position + 1 : 0,
      setType: prev?.setType === 'warmup' ? 'normal' : (prev?.setType ?? 'normal'),
      targetWeight: prev?.targetWeight ?? null,
      targetReps: prev?.targetReps ?? null,
      targetDurationSeconds: prev?.targetDurationSeconds ?? null,
    })
    .run();
  return id;
}

export class RoutineSetValidationException extends Error {
  constructor(public readonly field: keyof RoutineSetPatch) {
    super(`Invalid value for ${field}`);
    this.name = 'RoutineSetValidationException';
  }
}

export function updateRoutineSet(db: AppDb, setId: string, patch: RoutineSetPatch): void {
  const { targetWeight: w, targetReps: r, targetDurationSeconds: d, setType } = patch;
  if (w != null && !(Number.isFinite(w) && w >= 0 && w <= LIMITS.maxWeightKg))
    throw new RoutineSetValidationException('targetWeight');
  if (r != null && !(Number.isInteger(r) && r >= 0 && r <= LIMITS.maxReps))
    throw new RoutineSetValidationException('targetReps');
  if (d != null && !(Number.isInteger(d) && d >= 0 && d <= LIMITS.maxDurationSeconds))
    throw new RoutineSetValidationException('targetDurationSeconds');
  if (setType != null && !SET_TYPES.includes(setType)) throw new RoutineSetValidationException('setType');
  if (!Object.keys(patch).length) return;
  db.update(routineSets).set(patch).where(eq(routineSets.id, setId)).run();
}

export function deleteRoutineSet(db: AppDb, setId: string): void {
  const set = db.select().from(routineSets).where(eq(routineSets.id, setId)).get();
  if (!set) return;
  db.transaction((tx) => {
    tx.delete(routineSets).where(eq(routineSets.id, setId)).run();
    renumber(tx as unknown as AppDb, 'sets', set.routineExerciseId);
  });
}

// ---------- Rutina ↔ sesión ----------

export type StartFromRoutineResult =
  | { ok: true; workoutId: string }
  | { ok: false; reason: 'activeExists'; workoutId: string }
  | { ok: false; reason: 'notFound' };

/**
 * Empieza una sesión con los ejercicios y series objetivo de la rutina ya
 * cargados (sin completar). Si ya hay una sesión en curso, no crea otra.
 */
export function startWorkoutFromRoutine(db: AppDb, routineId: string, now: number = Date.now()): StartFromRoutineResult {
  const active = getActiveWorkout(db);
  if (active) return { ok: false, reason: 'activeExists', workoutId: active.id };
  const detail = getRoutineDetail(db, routineId);
  if (!detail) return { ok: false, reason: 'notFound' };

  const workoutId = newId();
  db.transaction((tx) => {
    tx.insert(workouts).values({ id: workoutId, routineId, name: detail.routine.name, startedAt: now }).run();
    detail.exercises.forEach(({ routineExercise, sets }, i) => {
      const weId = newId();
      tx.insert(workoutExercises)
        .values({
          id: weId,
          workoutId,
          exerciseId: routineExercise.exerciseId,
          position: i,
          restSeconds: routineExercise.restSeconds,
          notes: routineExercise.notes,
        })
        .run();
      const template = sets.length ? sets : [null];
      template.forEach((s, k) => {
        tx.insert(workoutSets)
          .values({
            id: newId(),
            workoutExerciseId: weId,
            position: k,
            setType: s?.setType ?? 'normal',
            weight: s?.targetWeight ?? null,
            reps: s?.targetReps ?? null,
            durationSeconds: s?.targetDurationSeconds ?? null,
          })
          .run();
      });
    });
  });
  return { ok: true, workoutId };
}

/**
 * Crea una rutina a partir de una sesión: mismos ejercicios, descansos y
 * series completadas como objetivos (peso, reps, tiempo y tipo).
 */
export function saveWorkoutAsRoutine(db: AppDb, workoutId: string, name: string): string | null {
  const workout = db.select().from(workouts).where(eq(workouts.id, workoutId)).get();
  if (!workout) return null;
  const wes = db
    .select()
    .from(workoutExercises)
    .where(eq(workoutExercises.workoutId, workoutId))
    .orderBy(asc(workoutExercises.position))
    .all();

  const routineId = createRoutine(db, name || workout.name);
  db.transaction((tx) => {
    let position = 0;
    for (const we of wes) {
      const sets = tx
        .select()
        .from(workoutSets)
        .where(and(eq(workoutSets.workoutExerciseId, we.id), eq(workoutSets.completed, true)))
        .orderBy(asc(workoutSets.position))
        .all();
      if (!sets.length) continue;
      const reId = newId();
      tx.insert(routineExercises)
        .values({ id: reId, routineId, exerciseId: we.exerciseId, position: position++, restSeconds: we.restSeconds })
        .run();
      sets.forEach((s, k) =>
        tx
          .insert(routineSets)
          .values({
            id: newId(),
            routineExerciseId: reId,
            position: k,
            setType: s.setType,
            targetWeight: s.weight,
            targetReps: s.reps,
            targetDurationSeconds: s.durationSeconds,
          })
          .run(),
      );
    }
  });
  return routineId;
}

// ---------- Edición con deshacer ----------

export interface RoutineSnapshot {
  routine: Routine;
  routineExercises: RoutineExercise[];
  sets: RoutineSet[];
}

export function snapshotRoutine(db: AppDb, routineId: string): RoutineSnapshot | null {
  const routine = db.select().from(routines).where(eq(routines.id, routineId)).get();
  if (!routine) return null;
  const res = db.select().from(routineExercises).where(eq(routineExercises.routineId, routineId)).all();
  const sets = res.length
    ? db
        .select()
        .from(routineSets)
        .where(
          inArray(
            routineSets.routineExerciseId,
            res.map((r) => r.id),
          ),
        )
        .all()
    : [];
  return { routine, routineExercises: res, sets };
}

/**
 * Restaura la rutina tal y como estaba. Ojo: borrar la rutina pondría a NULL
 * el routine_id de sus sesiones, así que aquí solo se reemplaza su contenido.
 */
export function restoreRoutine(db: AppDb, snapshot: RoutineSnapshot): void {
  const { routine } = snapshot;
  db.transaction((tx) => {
    tx.delete(routineExercises).where(eq(routineExercises.routineId, routine.id)).run();
    tx.update(routines)
      .set({ name: routine.name, notes: routine.notes, sortOrder: routine.sortOrder, updatedAt: routine.updatedAt })
      .where(eq(routines.id, routine.id))
      .run();
    if (snapshot.routineExercises.length) tx.insert(routineExercises).values(snapshot.routineExercises).run();
    if (snapshot.sets.length) tx.insert(routineSets).values(snapshot.sets).run();
  });
}

// ---------- Internas ----------

function renumber(db: AppDb, what: 'exercises' | 'sets', parentId: string): void {
  if (what === 'exercises') {
    db.select({ id: routineExercises.id })
      .from(routineExercises)
      .where(eq(routineExercises.routineId, parentId))
      .orderBy(asc(routineExercises.position))
      .all()
      .forEach((r, i) => db.update(routineExercises).set({ position: i }).where(eq(routineExercises.id, r.id)).run());
  } else {
    db.select({ id: routineSets.id })
      .from(routineSets)
      .where(eq(routineSets.routineExerciseId, parentId))
      .orderBy(asc(routineSets.position))
      .all()
      .forEach((r, i) => db.update(routineSets).set({ position: i }).where(eq(routineSets.id, r.id)).run());
  }
}

/** Igual que reorderWorkoutExercises, para los ejercicios de una rutina. */
export function reorderRoutineExercises(db: AppDb, routineId: string, orderedIds: readonly string[]): boolean {
  const current = db
    .select({ id: routineExercises.id })
    .from(routineExercises)
    .where(eq(routineExercises.routineId, routineId))
    .all()
    .map((r) => r.id);
  if (!isPermutation(current, orderedIds)) return false;
  db.transaction((tx) => {
    orderedIds.forEach((id, position) => {
      tx.update(routineExercises).set({ position }).where(eq(routineExercises.id, id)).run();
    });
  });
  return true;
}

/** Orden de las rutinas en la pantalla de inicio. */
export function reorderRoutines(db: AppDb, orderedIds: readonly string[]): boolean {
  const current = db
    .select({ id: routines.id })
    .from(routines)
    .all()
    .map((r) => r.id);
  if (!isPermutation(current, orderedIds)) return false;
  db.transaction((tx) => {
    orderedIds.forEach((id, sortOrder) => {
      tx.update(routines).set({ sortOrder }).where(eq(routines.id, id)).run();
    });
  });
  return true;
}
