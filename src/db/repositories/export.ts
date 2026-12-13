import { asc, inArray, isNotNull } from 'drizzle-orm';

import {
  exercises,
  routineExercises,
  routineSets,
  routines,
  workoutExercises,
  workoutSets,
  workouts,
  type Exercise,
} from '../schema';
import type { AppDb } from '../types';

/**
 * Exportación de los datos del usuario.
 *
 * - JSON: copia completa y legible (pesos en kg, fechas ISO 8601).
 * - CSV: una fila por serie completada, para hojas de cálculo.
 *
 * Solo se exportan sesiones terminadas; la sesión en curso no.
 */

export const EXPORT_FORMAT = 'forja-export';
export const EXPORT_VERSION = 1;

type NameFn = (ex: Pick<Exercise, 'name' | 'builtinKey'>) => string;

function iso(ts: number | null): string | null {
  return ts == null ? null : new Date(ts).toISOString();
}

function groupBy<T, K>(items: readonly T[], key: (item: T) => K): Map<K, T[]> {
  const map = new Map<K, T[]>();
  for (const item of items) {
    const k = key(item);
    const list = map.get(k);
    if (list) list.push(item);
    else map.set(k, [item]);
  }
  return map;
}

function loadWorkouts(db: AppDb) {
  const ws = db.select().from(workouts).where(isNotNull(workouts.finishedAt)).orderBy(asc(workouts.startedAt)).all();
  const ids = ws.map((w) => w.id);
  const wes = ids.length
    ? db.select().from(workoutExercises).where(inArray(workoutExercises.workoutId, ids)).orderBy(asc(workoutExercises.position)).all()
    : [];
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
        .orderBy(asc(workoutSets.position))
        .all()
    : [];
  return { ws, wesByWorkout: groupBy(wes, (w) => w.workoutId), setsByWe: groupBy(sets, (s) => s.workoutExerciseId) };
}

export function buildJsonExport(db: AppDb, name: NameFn, now: number = Date.now()) {
  const allExercises = db.select().from(exercises).orderBy(asc(exercises.name)).all();
  const exById = new Map(allExercises.map((e) => [e.id, e]));
  const exName = (id: string) => {
    const e = exById.get(id);
    return e ? name(e) : id;
  };

  const rs = db.select().from(routines).orderBy(asc(routines.sortOrder), asc(routines.createdAt)).all();
  const res = db.select().from(routineExercises).orderBy(asc(routineExercises.position)).all();
  const rsets = db.select().from(routineSets).orderBy(asc(routineSets.position)).all();
  const resByRoutine = groupBy(res, (r) => r.routineId);
  const rsetsByRe = groupBy(rsets, (s) => s.routineExerciseId);

  const { ws, wesByWorkout, setsByWe } = loadWorkouts(db);

  return {
    format: EXPORT_FORMAT,
    version: EXPORT_VERSION,
    exportedAt: iso(now),
    weightUnit: 'kg',
    exercises: allExercises.map((e) => ({
      id: e.id,
      builtinKey: e.builtinKey,
      name: name(e),
      muscleGroup: e.muscleGroup,
      equipment: e.equipment,
      logType: e.logType,
      custom: e.isCustom,
      notes: e.notes,
      archived: e.archivedAt != null,
    })),
    routines: rs.map((r) => ({
      id: r.id,
      name: r.name,
      notes: r.notes,
      exercises: (resByRoutine.get(r.id) ?? []).map((re) => ({
        exerciseId: re.exerciseId,
        exercise: exName(re.exerciseId),
        restSeconds: re.restSeconds,
        notes: re.notes,
        sets: (rsetsByRe.get(re.id) ?? []).map((s) => ({
          setType: s.setType,
          targetWeight: s.targetWeight,
          targetReps: s.targetReps,
          targetDurationSeconds: s.targetDurationSeconds,
        })),
      })),
    })),
    workouts: ws.map((w) => ({
      id: w.id,
      name: w.name,
      routineId: w.routineId,
      startedAt: iso(w.startedAt),
      finishedAt: iso(w.finishedAt),
      notes: w.notes,
      exercises: (wesByWorkout.get(w.id) ?? []).map((we) => ({
        exerciseId: we.exerciseId,
        exercise: exName(we.exerciseId),
        restSeconds: we.restSeconds,
        notes: we.notes,
        sets: (setsByWe.get(we.id) ?? []).map((s) => ({
          setType: s.setType,
          weight: s.weight,
          reps: s.reps,
          durationSeconds: s.durationSeconds,
          rpe: s.rpe,
          completed: s.completed,
        })),
      })),
    })),
  };
}

export const CSV_COLUMNS = [
  'date',
  'workout',
  'workout_duration_seconds',
  'exercise',
  'set_number',
  'set_type',
  'weight_kg',
  'reps',
  'seconds',
  'rpe',
  'workout_notes',
] as const;

/** Comillas solo cuando hacen falta (RFC 4180). */
export function csvField(value: string | number | null | undefined): string {
  if (value == null) return '';
  const s = String(value);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function buildCsvExport(db: AppDb, name: NameFn): string {
  const allExercises = db.select().from(exercises).all();
  const exById = new Map(allExercises.map((e) => [e.id, e]));
  const { ws, wesByWorkout, setsByWe } = loadWorkouts(db);

  const lines = [CSV_COLUMNS.join(',')];
  for (const w of ws) {
    const duration = w.finishedAt != null ? Math.round((w.finishedAt - w.startedAt) / 1000) : null;
    for (const we of wesByWorkout.get(w.id) ?? []) {
      const ex = exById.get(we.exerciseId);
      const completed = (setsByWe.get(we.id) ?? []).filter((s) => s.completed);
      completed.forEach((s, i) => {
        lines.push(
          [
            iso(w.startedAt),
            w.name,
            duration,
            ex ? name(ex) : we.exerciseId,
            i + 1,
            s.setType,
            s.weight,
            s.reps,
            s.durationSeconds,
            s.rpe,
            w.notes,
          ]
            .map(csvField)
            .join(','),
        );
      });
    }
  }
  // CRLF: lo que esperan Excel y la RFC.
  return lines.join('\r\n') + '\r\n';
}

/** Para comprobar si hay algo que exportar. */
export function countFinishedWorkouts(db: AppDb): number {
  return db.select({ id: workouts.id }).from(workouts).where(isNotNull(workouts.finishedAt)).all().length;
}


