import { createCustomExercise, listExercisesQuery } from '../repositories/exercises';
import { buildJsonExport } from '../repositories/export';
import { listFinishedWorkouts } from '../repositories/history';
import { applyImport, ImportError, parseBackup, previewImport } from '../repositories/import';
import { addExercisesToRoutine, createRoutine, listRoutines } from '../repositories/routines';
import { getExerciseRecords } from '../repositories/stats';
import {
  addExercisesToWorkout,
  addSet,
  finishWorkout,
  getWorkoutDetail,
  startEmptyWorkout,
  toggleSetCompleted,
  updateSet,
} from '../repositories/workouts';
import { seedBuiltinExercises } from '../seed';
import type { AppDb } from '../types';
import { createTestDb } from '@/test/testDb';

// eslint-disable-next-line @typescript-eslint/no-require-imports -- jest.mock no permite imports externos
jest.mock('@/lib/id', () => ({ newId: () => require('node:crypto').randomUUID() }));

const name = (e: { name: string }) => e.name;

function freshDb(): AppDb {
  const db = createTestDb();
  seedBuiltinExercises(db);
  return db;
}

function builtinId(db: AppDb, key: string): string {
  return listExercisesQuery(db).all().find((e) => e.builtinKey === key)!.id;
}

function logWorkout(db: AppDb, exerciseId: string, startedAt: number, weight: number) {
  const w = startEmptyWorkout(db, 'Sesión', startedAt);
  const [we] = addExercisesToWorkout(db, w, [exerciseId]);
  addSet(db, we!);
  const sets = getWorkoutDetail(db, w)!.exercises[0]!.sets;
  updateSet(db, sets[0]!.id, { weight: weight / 2, reps: 10, setType: 'warmup' });
  updateSet(db, sets[1]!.id, { weight, reps: 5, rpe: 8.5 });
  sets.forEach((s) => toggleSetCompleted(db, s.id));
  finishWorkout(db, w, startedAt + 3_600_000);
  return w;
}

/** Base de origen: dos sesiones, una rutina y un ejercicio propio. */
function sourceDb() {
  const db = freshDb();
  const squat = builtinId(db, 'squat_barbell');
  const custom = createCustomExercise(db, {
    name: 'Sentadilla búlgara',
    muscleGroup: 'quads',
    equipment: 'dumbbell',
    logType: 'weight_reps',
  });
  logWorkout(db, squat, Date.UTC(2026, 0, 5), 100);
  logWorkout(db, custom, Date.UTC(2026, 0, 8), 20);
  const r = createRoutine(db, 'Pierna');
  addExercisesToRoutine(db, r, [squat, custom]);
  const text = JSON.stringify(buildJsonExport(db, name));
  return { db, text };
}

const summarize = (db: AppDb) =>
  listFinishedWorkouts(db).map((i) => ({
    id: i.workout.id,
    startedAt: i.workout.startedAt,
    finishedAt: i.workout.finishedAt,
    lines: i.exercises.map((l) => ({ name: l.exercise.name, sets: l.setCount })),
  }));

describe('importar', () => {
  it('restaura todo en una instalación nueva (los ids de los incluidos cambian)', () => {
    const { db: src, text } = sourceDb();
    const dst = freshDb();
    expect(builtinId(dst, 'squat_barbell')).not.toBe(builtinId(src, 'squat_barbell'));

    const backup = parseBackup(text);
    expect(previewImport(dst, backup)).toEqual({
      workouts: 2,
      routines: 1,
      exercises: 1,
      skippedWorkouts: 0,
      skippedRoutines: 0,
    });
    applyImport(dst, backup);

    expect(summarize(dst)).toEqual(summarize(src));
    // Las series y el RPE llegan intactos: los récords salen iguales.
    expect(getExerciseRecords(dst, builtinId(dst, 'squat_barbell'))).toEqual(
      getExerciseRecords(src, builtinId(src, 'squat_barbell')),
    );
    const routine = listRoutines(dst)[0]!;
    expect(routine.routine.name).toBe('Pierna');
    expect(routine.exercises.map((e) => e.exercise.builtinKey ?? e.exercise.name)).toEqual([
      'squat_barbell',
      'Sentadilla búlgara',
    ]);
  });

  it('importar dos veces no duplica nada', () => {
    const { text } = sourceDb();
    const dst = freshDb();
    applyImport(dst, parseBackup(text));
    const exercisesBefore = listExercisesQuery(dst).all().length;
    const second = applyImport(dst, parseBackup(text));
    expect(second).toEqual({ workouts: 0, routines: 0, exercises: 0, skippedWorkouts: 2, skippedRoutines: 1 });
    expect(listFinishedWorkouts(dst)).toHaveLength(2);
    expect(listExercisesQuery(dst).all()).toHaveLength(exercisesBefore);
  });

  it('en la misma instalación no cambia nada', () => {
    const { db, text } = sourceDb();
    const before = summarize(db);
    expect(applyImport(db, parseBackup(text))).toMatchObject({ workouts: 0, routines: 0, exercises: 0 });
    expect(summarize(db)).toEqual(before);
  });

  it('reutiliza un ejercicio propio con el mismo nombre (sin tildes ni mayúsculas)', () => {
    const { text } = sourceDb();
    const dst = freshDb();
    const mine = createCustomExercise(dst, {
      name: 'SENTADILLA BULGARA',
      muscleGroup: 'quads',
      equipment: 'dumbbell',
      logType: 'weight_reps',
    });
    expect(applyImport(dst, parseBackup(text)).exercises).toBe(0);
    const imported = listFinishedWorkouts(dst).find((i) => i.exercises[0]!.exercise.id === mine);
    expect(imported).toBeDefined();
  });

  it('un incluido desconocido se crea como ejercicio propio si se usa', () => {
    const { text } = sourceDb();
    const data = JSON.parse(text);
    const squat = data.exercises.find((e: { builtinKey: string }) => e.builtinKey === 'squat_barbell');
    squat.builtinKey = 'future_exercise';
    squat.name = 'Ejercicio del futuro';
    const dst = freshDb();
    expect(applyImport(dst, parseBackup(JSON.stringify(data))).exercises).toBe(2);
    expect(listExercisesQuery(dst).all().some((e) => e.name === 'Ejercicio del futuro' && e.isCustom)).toBe(true);
  });
});

describe('parseBackup', () => {
  const code = (text: string) => {
    try {
      parseBackup(text);
      return 'ok';
    } catch (e) {
      return e instanceof ImportError ? e.code : 'other';
    }
  };

  it('rechaza archivos que no son una copia válida', () => {
    expect(code('no es json')).toBe('invalidJson');
    expect(code('{"hola": 1}')).toBe('notBackup');
    expect(code('{"format":"forja-export","version":99}')).toBe('newerVersion');
    expect(code('{"format":"forja-export","version":1,"exercises":[],"routines":[],"workouts":{}}')).toBe('invalidData');
  });

  it('rechaza valores fuera de rango o ejercicios que faltan', () => {
    const { text } = sourceDb();
    const base = JSON.parse(text);

    const badWeight = structuredClone(base);
    badWeight.workouts[0].exercises[0].sets[0].weight = 99999;
    expect(code(JSON.stringify(badWeight))).toBe('invalidData');

    const badDate = structuredClone(base);
    badDate.workouts[0].finishedAt = '2000-01-01T00:00:00Z';
    expect(code(JSON.stringify(badDate))).toBe('invalidData');

    const missing = structuredClone(base);
    missing.exercises = missing.exercises.filter((e: { builtinKey: string }) => e.builtinKey !== 'squat_barbell');
    expect(code(JSON.stringify(missing))).toBe('invalidData');

    // Con BOM al principio también vale.
    expect(code(`﻿${text}`)).toBe('ok');
  });

  it('un archivo inválido no escribe nada', () => {
    const dst = freshDb();
    expect(() => parseBackup('{"format":"forja-export","version":1}')).toThrow(ImportError);
    expect(listFinishedWorkouts(dst)).toHaveLength(0);
  });
});
