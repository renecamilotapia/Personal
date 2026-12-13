import { eq, max } from 'drizzle-orm';

import { newId } from '@/lib/id';

import {
  EQUIPMENT,
  LOG_TYPES,
  MUSCLE_GROUPS,
  SET_TYPES,
  exercises,
  routineExercises,
  routineSets,
  routines,
  workoutExercises,
  workoutSets,
  workouts,
  type Equipment,
  type LogType,
  type MuscleGroup,
  type SetType,
} from '../schema';
import type { AppDb } from '../types';
import { EXERCISE_NAME_MAX_LENGTH } from './exercises';
import { EXPORT_FORMAT, EXPORT_VERSION } from './export';
import { ROUTINE_NAME_MAX_LENGTH } from './routines';
import { LIMITS } from './workouts';

/**
 * Importar una copia JSON hecha con «Exportar copia completa».
 *
 * Es una fusión, nunca un reemplazo: lo que ya tienes no se toca, y lo que ya
 * existe (mismo id) se salta. Así importar dos veces el mismo archivo no
 * duplica nada, y se puede pasar el historial a un móvil nuevo.
 *
 * Ejercicios: los incluidos se emparejan por `builtinKey` (sus ids cambian
 * entre instalaciones); los propios, por id o por nombre.
 */

// ---------- Tipos de la copia (ya validados) ----------

export interface BackupExercise {
  id: string;
  builtinKey: string | null;
  name: string;
  muscleGroup: MuscleGroup;
  equipment: Equipment;
  logType: LogType;
  notes: string | null;
  archived: boolean;
}

export interface BackupWorkoutSet {
  setType: SetType;
  weight: number | null;
  reps: number | null;
  durationSeconds: number | null;
  rpe: number | null;
  completed: boolean;
}

export interface BackupRoutineSet {
  setType: SetType;
  targetWeight: number | null;
  targetReps: number | null;
  targetDurationSeconds: number | null;
}

interface BackupBlock<S> {
  exerciseId: string;
  restSeconds: number | null;
  notes: string | null;
  sets: S[];
}

export interface BackupRoutine {
  id: string;
  name: string;
  notes: string | null;
  exercises: BackupBlock<BackupRoutineSet>[];
}

export interface BackupWorkout {
  id: string;
  name: string;
  routineId: string | null;
  startedAt: number;
  finishedAt: number;
  notes: string | null;
  exercises: BackupBlock<BackupWorkoutSet>[];
}

export interface Backup {
  exportedAt: number | null;
  exercises: BackupExercise[];
  routines: BackupRoutine[];
  workouts: BackupWorkout[];
}

// ---------- Validación ----------

export type ImportErrorCode = 'invalidJson' | 'notBackup' | 'newerVersion' | 'invalidData';

export class ImportError extends Error {
  constructor(
    public readonly code: ImportErrorCode,
    detail?: string,
  ) {
    super(detail ? `${code}: ${detail}` : code);
    this.name = 'ImportError';
  }
}

type Obj = Record<string, unknown>;

function fail(path: string): never {
  throw new ImportError('invalidData', path);
}

function obj(v: unknown, path: string): Obj {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) fail(path);
  return v as Obj;
}

function arr(v: unknown, path: string): unknown[] {
  if (!Array.isArray(v)) fail(path);
  return v;
}

function str(v: unknown, path: string, maxLength: number): string {
  if (typeof v !== 'string') fail(path);
  const clean = v.trim().replace(/\s+/g, ' ').slice(0, maxLength);
  if (!clean) fail(path);
  return clean;
}

function optStr(v: unknown, path: string, maxLength = 2000): string | null {
  if (v == null) return null;
  if (typeof v !== 'string') fail(path);
  return v.trim().slice(0, maxLength) || null;
}

function bool(v: unknown, path: string): boolean {
  if (typeof v !== 'boolean') fail(path);
  return v;
}

function oneOf<T extends string>(v: unknown, options: readonly T[], path: string): T {
  if (typeof v !== 'string' || !(options as readonly string[]).includes(v)) fail(path);
  return v as T;
}

function optNum(v: unknown, path: string, min: number, maxValue: number, integer = false): number | null {
  if (v == null) return null;
  if (typeof v !== 'number' || !Number.isFinite(v) || v < min || v > maxValue) fail(path);
  if (integer && !Number.isInteger(v)) fail(path);
  return v;
}

function date(v: unknown, path: string): number {
  const ts = typeof v === 'string' ? Date.parse(v) : NaN;
  if (!Number.isFinite(ts)) fail(path);
  return ts;
}

function block<S>(v: unknown, path: string, set: (s: unknown, p: string) => S): BackupBlock<S> {
  const o = obj(v, path);
  return {
    exerciseId: str(o.exerciseId, `${path}.exerciseId`, 100),
    restSeconds: optNum(o.restSeconds, `${path}.restSeconds`, 0, 3600, true),
    notes: optStr(o.notes, `${path}.notes`),
    sets: arr(o.sets, `${path}.sets`).map((s, i) => set(s, `${path}.sets[${i}]`)),
  };
}

function workoutSet(v: unknown, path: string): BackupWorkoutSet {
  const o = obj(v, path);
  return {
    setType: oneOf(o.setType, SET_TYPES, `${path}.setType`),
    weight: optNum(o.weight, `${path}.weight`, 0, LIMITS.maxWeightKg),
    reps: optNum(o.reps, `${path}.reps`, 0, LIMITS.maxReps, true),
    durationSeconds: optNum(o.durationSeconds, `${path}.durationSeconds`, 0, LIMITS.maxDurationSeconds, true),
    rpe: optNum(o.rpe, `${path}.rpe`, LIMITS.minRpe, LIMITS.maxRpe),
    completed: bool(o.completed, `${path}.completed`),
  };
}

function routineSet(v: unknown, path: string): BackupRoutineSet {
  const o = obj(v, path);
  return {
    setType: oneOf(o.setType, SET_TYPES, `${path}.setType`),
    targetWeight: optNum(o.targetWeight, `${path}.targetWeight`, 0, LIMITS.maxWeightKg),
    targetReps: optNum(o.targetReps, `${path}.targetReps`, 0, LIMITS.maxReps, true),
    targetDurationSeconds: optNum(o.targetDurationSeconds, `${path}.targetDurationSeconds`, 0, LIMITS.maxDurationSeconds, true),
  };
}

/** Lee y valida el texto del archivo. Lanza ImportError si no sirve. */
export function parseBackup(text: string): Backup {
  let raw: unknown;
  try {
    raw = JSON.parse(text.replace(/^﻿/, ''));
  } catch {
    throw new ImportError('invalidJson');
  }
  if (typeof raw !== 'object' || raw === null || (raw as Obj).format !== EXPORT_FORMAT) {
    throw new ImportError('notBackup');
  }
  const root = raw as Obj;
  if (typeof root.version !== 'number' || root.version > EXPORT_VERSION) throw new ImportError('newerVersion');

  const backup: Backup = {
    exportedAt: typeof root.exportedAt === 'string' ? date(root.exportedAt, 'exportedAt') : null,
    exercises: arr(root.exercises, 'exercises').map((v, i) => {
      const p = `exercises[${i}]`;
      const o = obj(v, p);
      return {
        id: str(o.id, `${p}.id`, 100),
        builtinKey: o.builtinKey == null ? null : str(o.builtinKey, `${p}.builtinKey`, 100),
        name: str(o.name, `${p}.name`, EXERCISE_NAME_MAX_LENGTH),
        muscleGroup: oneOf(o.muscleGroup, MUSCLE_GROUPS, `${p}.muscleGroup`),
        equipment: oneOf(o.equipment, EQUIPMENT, `${p}.equipment`),
        logType: oneOf(o.logType, LOG_TYPES, `${p}.logType`),
        notes: optStr(o.notes, `${p}.notes`),
        archived: o.archived == null ? false : bool(o.archived, `${p}.archived`),
      };
    }),
    routines: arr(root.routines, 'routines').map((v, i) => {
      const p = `routines[${i}]`;
      const o = obj(v, p);
      return {
        id: str(o.id, `${p}.id`, 100),
        name: str(o.name, `${p}.name`, ROUTINE_NAME_MAX_LENGTH),
        notes: optStr(o.notes, `${p}.notes`),
        exercises: arr(o.exercises, `${p}.exercises`).map((b, j) => block(b, `${p}.exercises[${j}]`, routineSet)),
      };
    }),
    workouts: arr(root.workouts, 'workouts').map((v, i) => {
      const p = `workouts[${i}]`;
      const o = obj(v, p);
      const startedAt = date(o.startedAt, `${p}.startedAt`);
      const finishedAt = date(o.finishedAt, `${p}.finishedAt`);
      if (finishedAt < startedAt) fail(`${p}.finishedAt`);
      return {
        id: str(o.id, `${p}.id`, 100),
        name: str(o.name, `${p}.name`, 200),
        routineId: o.routineId == null ? null : str(o.routineId, `${p}.routineId`, 100),
        startedAt,
        finishedAt,
        notes: optStr(o.notes, `${p}.notes`),
        exercises: arr(o.exercises, `${p}.exercises`).map((b, j) => block(b, `${p}.exercises[${j}]`, workoutSet)),
      };
    }),
  };

  // Cada ejercicio usado tiene que estar en la lista de ejercicios.
  const known = new Set(backup.exercises.map((e) => e.id));
  for (const item of [...backup.routines, ...backup.workouts]) {
    for (const b of item.exercises) if (!known.has(b.exerciseId)) fail(`exerciseId ${b.exerciseId}`);
  }
  return backup;
}

// ---------- Plan e importación ----------

export interface ImportSummary {
  workouts: number;
  routines: number;
  exercises: number;
  /** Ya estaban (mismo id): no se tocan. */
  skippedWorkouts: number;
  skippedRoutines: number;
}

const normalize = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLocaleLowerCase()
    .trim();

interface Plan {
  summary: ImportSummary;
  newWorkouts: BackupWorkout[];
  newRoutines: BackupRoutine[];
  /** id en la copia → id local (existente o por crear). */
  exerciseMap: Map<string, string>;
  exercisesToCreate: BackupExercise[];
}

function makePlan(db: AppDb, backup: Backup): Plan {
  const local = db.select().from(exercises).all();
  const byKey = new Map(local.filter((e) => e.builtinKey).map((e) => [e.builtinKey!, e.id]));
  const byId = new Set(local.map((e) => e.id));
  const customByName = new Map(local.filter((e) => e.isCustom).map((e) => [`${normalize(e.name)}|${e.logType}`, e.id]));

  const workoutIds = new Set(db.select({ id: workouts.id }).from(workouts).all().map((w) => w.id));
  const routineIds = new Set(db.select({ id: routines.id }).from(routines).all().map((r) => r.id));
  const newWorkouts = backup.workouts.filter((w) => !workoutIds.has(w.id));
  const newRoutines = backup.routines.filter((r) => !routineIds.has(r.id));

  const used = new Set<string>();
  for (const item of [...newWorkouts, ...newRoutines]) for (const b of item.exercises) used.add(b.exerciseId);

  const exerciseMap = new Map<string, string>();
  const exercisesToCreate: BackupExercise[] = [];
  for (const e of backup.exercises) {
    const match =
      (e.builtinKey ? byKey.get(e.builtinKey) : undefined) ??
      (byId.has(e.id) ? e.id : undefined) ??
      customByName.get(`${normalize(e.name)}|${e.logType}`);
    if (match) {
      exerciseMap.set(e.id, match);
      continue;
    }
    // Los propios se restauran siempre; un incluido que esta versión no
    // conoce, solo si hace falta (y entonces como ejercicio propio).
    if (e.builtinKey == null || used.has(e.id)) {
      exercisesToCreate.push(e);
      exerciseMap.set(e.id, e.id);
    }
  }

  return {
    newWorkouts,
    newRoutines,
    exerciseMap,
    exercisesToCreate,
    summary: {
      workouts: newWorkouts.length,
      routines: newRoutines.length,
      exercises: exercisesToCreate.length,
      skippedWorkouts: backup.workouts.length - newWorkouts.length,
      skippedRoutines: backup.routines.length - newRoutines.length,
    },
  };
}

/** Qué se añadiría, sin escribir nada (para pedir confirmación). */
export function previewImport(db: AppDb, backup: Backup): ImportSummary {
  return makePlan(db, backup).summary;
}

/** Importa todo en una transacción: o entra entero o no entra nada. */
export function applyImport(db: AppDb, backup: Backup): ImportSummary {
  const plan = makePlan(db, backup);
  const ex = (id: string) => plan.exerciseMap.get(id)!;

  db.transaction((tx) => {
    for (const e of plan.exercisesToCreate) {
      tx.insert(exercises)
        .values({
          id: ex(e.id),
          builtinKey: null,
          name: e.name,
          muscleGroup: e.muscleGroup,
          equipment: e.equipment,
          logType: e.logType,
          isCustom: true,
          notes: e.notes,
          archivedAt: e.archived ? Date.now() : null,
        })
        .run();
    }

    const last = tx.select({ value: max(routines.sortOrder) }).from(routines).get();
    let sortOrder = (last?.value ?? -1) + 1;
    for (const r of plan.newRoutines) {
      tx.insert(routines).values({ id: r.id, name: r.name, notes: r.notes, sortOrder: sortOrder++ }).run();
      r.exercises.forEach((b, position) => {
        const reId = newId();
        tx.insert(routineExercises)
          .values({ id: reId, routineId: r.id, exerciseId: ex(b.exerciseId), position, restSeconds: b.restSeconds, notes: b.notes })
          .run();
        b.sets.forEach((s, i) => {
          tx.insert(routineSets).values({ id: newId(), routineExerciseId: reId, position: i, ...s }).run();
        });
      });
    }

    for (const w of plan.newWorkouts) {
      const routineExists =
        w.routineId != null && tx.select({ id: routines.id }).from(routines).where(eq(routines.id, w.routineId)).get();
      tx.insert(workouts)
        .values({
          id: w.id,
          name: w.name,
          routineId: routineExists ? w.routineId : null,
          startedAt: w.startedAt,
          finishedAt: w.finishedAt,
          notes: w.notes,
        })
        .run();
      w.exercises.forEach((b, position) => {
        const weId = newId();
        tx.insert(workoutExercises)
          .values({ id: weId, workoutId: w.id, exerciseId: ex(b.exerciseId), position, restSeconds: b.restSeconds, notes: b.notes })
          .run();
        b.sets.forEach((s, i) => {
          tx.insert(workoutSets)
            .values({ id: newId(), workoutExerciseId: weId, position: i, ...s, completedAt: s.completed ? w.finishedAt : null })
            .run();
        });
      });
    }
  });

  return plan.summary;
}
