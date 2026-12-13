import { listExercisesQuery } from '../repositories/exercises';
import { buildCsvExport, buildJsonExport, countFinishedWorkouts, csvField } from '../repositories/export';
import {
  addExercisesToRoutine,
  addRoutineSet,
  createRoutine,
  getRoutineDetail,
  listRoutines,
  reorderRoutineExercises,
  reorderRoutines,
  updateRoutineSet,
} from '../repositories/routines';
import {
  addExercisesToWorkout,
  addSet,
  finishWorkout,
  getWorkoutDetail,
  isPermutation,
  reorderWorkoutExercises,
  startEmptyWorkout,
  toggleSetCompleted,
  updateSet,
} from '../repositories/workouts';
import { seedBuiltinExercises } from '../seed';
import type { AppDb } from '../types';
import { createTestDb } from '@/test/testDb';

// eslint-disable-next-line @typescript-eslint/no-require-imports -- jest.mock no permite imports externos
jest.mock('@/lib/id', () => ({ newId: () => require('node:crypto').randomUUID() }));

let db: AppDb;
const ex: Record<string, string> = {};
const name = (e: { name: string; builtinKey: string | null }) => (e.builtinKey ? `[${e.builtinKey}]` : e.name);

beforeEach(() => {
  db = createTestDb();
  seedBuiltinExercises(db);
  for (const e of listExercisesQuery(db).all()) if (e.builtinKey) ex[e.builtinKey] = e.id;
});

describe('isPermutation', () => {
  it('exige los mismos ids, sin repetidos', () => {
    expect(isPermutation(['a', 'b'], ['b', 'a'])).toBe(true);
    expect(isPermutation(['a', 'b'], ['a', 'a'])).toBe(false);
    expect(isPermutation(['a', 'b'], ['a'])).toBe(false);
    expect(isPermutation(['a', 'b'], ['a', 'c'])).toBe(false);
  });
});

describe('reordenar', () => {
  it('reordena los ejercicios de una sesión', () => {
    const w = startEmptyWorkout(db, 'W', 1000);
    const [a, b, c] = addExercisesToWorkout(db, w, [ex.squat_barbell!, ex.bench_press_barbell!, ex.pull_up!]);
    expect(reorderWorkoutExercises(db, w, [c!, a!, b!])).toBe(true);
    expect(getWorkoutDetail(db, w)!.exercises.map((e) => e.workoutExercise.id)).toEqual([c, a, b]);
  });

  it('no toca nada si la lista no coincide', () => {
    const w = startEmptyWorkout(db, 'W', 1000);
    const [a, b] = addExercisesToWorkout(db, w, [ex.squat_barbell!, ex.bench_press_barbell!]);
    expect(reorderWorkoutExercises(db, w, [b!])).toBe(false);
    expect(getWorkoutDetail(db, w)!.exercises.map((e) => e.workoutExercise.id)).toEqual([a, b]);
  });

  it('reordena los ejercicios de una rutina y las rutinas', () => {
    const r1 = createRoutine(db, 'Uno');
    const r2 = createRoutine(db, 'Dos');
    const [a, b] = addExercisesToRoutine(db, r1, [ex.squat_barbell!, ex.bench_press_barbell!]);
    expect(reorderRoutineExercises(db, r1, [b!, a!])).toBe(true);
    expect(getRoutineDetail(db, r1)!.exercises.map((e) => e.routineExercise.id)).toEqual([b, a]);

    expect(listRoutines(db).map((r) => r.routine.id)).toEqual([r1, r2]);
    expect(reorderRoutines(db, [r2, r1])).toBe(true);
    expect(listRoutines(db).map((r) => r.routine.id)).toEqual([r2, r1]);
    expect(reorderRoutines(db, [r2])).toBe(false);
  });
});

describe('exportar', () => {
  function logWorkout() {
    const w = startEmptyWorkout(db, 'Pierna, "pesada"', Date.UTC(2026, 0, 5, 10));
    const [we] = addExercisesToWorkout(db, w, [ex.squat_barbell!]);
    addSet(db, we!);
    addSet(db, we!);
    const sets = getWorkoutDetail(db, w)!.exercises[0]!.sets;
    updateSet(db, sets[0]!.id, { weight: 60, reps: 10, setType: 'warmup' });
    updateSet(db, sets[1]!.id, { weight: 100, reps: 5, rpe: 8 });
    updateSet(db, sets[2]!.id, { weight: 100, reps: 5 });
    toggleSetCompleted(db, sets[0]!.id);
    toggleSetCompleted(db, sets[1]!.id);
    // La tercera queda sin completar: al terminar se descarta.
    finishWorkout(db, w, Date.UTC(2026, 0, 5, 11));
    return w;
  }

  it('JSON: incluye ejercicios, rutinas y sesiones terminadas, no la sesión en curso', () => {
    const w = logWorkout();
    startEmptyWorkout(db, 'En curso', Date.UTC(2026, 0, 6));
    const r = createRoutine(db, 'Rutina');
    const [re] = addExercisesToRoutine(db, r, [ex.bench_press_barbell!]);
    const rs = addRoutineSet(db, re!);
    updateRoutineSet(db, rs, { targetWeight: 80, targetReps: 8 });

    const data = buildJsonExport(db, name, Date.UTC(2026, 0, 7));
    expect(data.format).toBe('forja-export');
    expect(data.exportedAt).toBe('2026-01-07T00:00:00.000Z');
    expect(data.exercises.length).toBeGreaterThan(100);
    expect(data.workouts).toHaveLength(1);
    expect(data.workouts[0]).toMatchObject({
      id: w,
      startedAt: '2026-01-05T10:00:00.000Z',
      finishedAt: '2026-01-05T11:00:00.000Z',
    });
    expect(data.workouts[0]!.exercises[0]!.exercise).toBe('[squat_barbell]');
    expect(data.workouts[0]!.exercises[0]!.sets.map((s) => s.weight)).toEqual([60, 100]);
    // Al añadir el ejercicio ya se crea una serie vacía; la nuestra es la segunda.
    expect(data.routines[0]!.exercises[0]!.sets[1]).toMatchObject({ targetWeight: 80, targetReps: 8 });
    // Es JSON válido.
    expect(JSON.parse(JSON.stringify(data)).workouts).toHaveLength(1);
  });

  it('CSV: una fila por serie completada, con comillas donde hace falta', () => {
    logWorkout();
    const csv = buildCsvExport(db, name);
    const lines = csv.trimEnd().split('\r\n');
    expect(lines[0]).toBe(
      'date,workout,workout_duration_seconds,exercise,set_number,set_type,weight_kg,reps,seconds,rpe,workout_notes',
    );
    expect(lines.slice(1)).toEqual([
      '2026-01-05T10:00:00.000Z,"Pierna, ""pesada""",3600,[squat_barbell],1,warmup,60,10,,,',
      '2026-01-05T10:00:00.000Z,"Pierna, ""pesada""",3600,[squat_barbell],2,normal,100,5,,8,',
    ]);
    expect(countFinishedWorkouts(db)).toBe(1);
  });

  it('csvField', () => {
    expect(csvField(null)).toBe('');
    expect(csvField('a\nb')).toBe('"a\nb"');
    expect(csvField(2.5)).toBe('2.5');
  });
});
