import { listExercisesQuery } from '../repositories/exercises';
import {
  getExerciseRecords,
  getExerciseSessions,
  getPreviousSets,
  getWorkoutComparisons,
  getWorkoutRecords,
} from '../repositories/stats';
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

let db: AppDb;
const ex: Record<string, string> = {};

beforeEach(() => {
  db = createTestDb();
  seedBuiltinExercises(db);
  for (const e of listExercisesQuery(db).all()) if (e.builtinKey) ex[e.builtinKey] = e.id;
});

/** Sesión con sentadilla: lista de [peso, reps]. finish=false la deja en curso. */
function squatSession(startedAt: number, sets: [number, number][], finish = true) {
  const id = startEmptyWorkout(db, `S${startedAt}`, startedAt);
  const [we] = addExercisesToWorkout(db, id, [ex.squat_barbell!]);
  for (let i = 1; i < sets.length; i++) addSet(db, we!);
  getWorkoutDetail(db, id)!.exercises[0]!.sets.forEach((s, i) => {
    updateSet(db, s.id, { weight: sets[i]![0], reps: sets[i]![1] });
    toggleSetCompleted(db, s.id);
  });
  if (finish) finishWorkout(db, id, startedAt + 1000);
  return id;
}

describe('historial por ejercicio', () => {
  it('lista sesiones terminadas, de la más reciente a la más antigua', () => {
    const a = squatSession(1000, [[100, 5]]);
    const b = squatSession(2000, [[105, 5], [105, 4]]);
    squatSession(3000, [[200, 1]], false); // en curso: no cuenta
    const sessions = getExerciseSessions(db, ex.squat_barbell!);
    expect(sessions.map((s) => [s.workoutId, s.sets.length])).toEqual([
      [b, 2],
      [a, 1],
    ]);
  });

  it('"Anterior": la última vez antes de esta sesión', () => {
    squatSession(1000, [[100, 5]]);
    squatSession(2000, [[105, 5], [105, 4]]);
    const current = squatSession(3000, [[0, 0]], false);
    const prev = getPreviousSets(db, ex.squat_barbell!, 3000, current);
    expect(prev.map((s) => [s.weight, s.reps])).toEqual([
      [105, 5],
      [105, 4],
    ]);
    // Al editar una sesión antigua, "Anterior" es la de antes de ella.
    expect(getPreviousSets(db, ex.squat_barbell!, 1999, 'x').map((s) => s.weight)).toEqual([100]);
    expect(getPreviousSets(db, ex.bench_press_barbell!, 3000, current)).toEqual([]);
  });
});

describe('récords', () => {
  it('récords del ejercicio sobre todo el historial', () => {
    squatSession(1000, [[100, 5]]);
    squatSession(2000, [[110, 3]]);
    const r = getExerciseRecords(db, ex.squat_barbell!);
    expect(r.maxWeight?.value).toBe(110);
    expect(r.bestSetVolume?.value).toBe(500);
  });

  it('récords batidos en una sesión (la primera vez no cuenta)', () => {
    const a = squatSession(1000, [[100, 5]]);
    const b = squatSession(2000, [[110, 3]]);
    const c = squatSession(3000, [[90, 5]]);
    expect(getWorkoutRecords(db, a)).toEqual([]);
    expect(getWorkoutRecords(db, b).map((r) => r.kind)).toEqual(['estimated1RM', 'maxWeight']);
    expect(getWorkoutRecords(db, c)).toEqual([]);
  });

  it('se calculan "a fecha de" la sesión: una posterior mejor no los borra', () => {
    squatSession(1000, [[100, 5]]);
    const b = squatSession(2000, [[110, 3]]);
    squatSession(3000, [[150, 1]]);
    expect(getWorkoutRecords(db, b).map((r) => r.kind)).toEqual(['estimated1RM', 'maxWeight']);
  });
});

describe('comparación con la vez anterior', () => {
  it('compara cada ejercicio con su sesión anterior', () => {
    const a = squatSession(1000, [[100, 5]]);
    squatSession(2000, [[100, 7]]);
    const c = squatSession(3000, [[105, 5]]);

    const cmp = getWorkoutComparisons(db, c).get(ex.squat_barbell!);
    expect(cmp).toMatchObject({ metric: 'estimated1RM', previousStartedAt: 2000 });
    expect(cmp!.current).toBeCloseTo(105 * (1 + 5 / 30));
    expect(cmp!.previous).toBeCloseTo(100 * (1 + 7 / 30));

    // La primera sesión no tiene con qué compararse.
    expect(getWorkoutComparisons(db, a).size).toBe(0);
  });
});
