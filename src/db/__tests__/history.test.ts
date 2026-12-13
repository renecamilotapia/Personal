import { listExercisesQuery } from '../repositories/exercises';
import {
  deleteWorkout,
  finalizeEditedWorkout,
  listFinishedWorkouts,
  restoreWorkout,
  snapshotWorkout,
  updateWorkoutTimes,
} from '../repositories/history';
import {
  addExercisesToWorkout,
  addSet,
  finishWorkout,
  getWorkoutDetail,
  renameWorkout,
  startEmptyWorkout,
  toggleSetCompleted,
  updateSet,
} from '../repositories/workouts';
import { workoutSets } from '../schema';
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

type SetSpec = { weight?: number | null; reps?: number; type?: 'normal' | 'warmup'; done?: boolean };

/** Crea y termina una sesión con las series indicadas por ejercicio. */
function logWorkout(name: string, startedAt: number, plan: [string, SetSpec[]][], finish = true) {
  const id = startEmptyWorkout(db, name, startedAt);
  const weIds = addExercisesToWorkout(
    db,
    id,
    plan.map(([key]) => ex[key]!),
  );
  plan.forEach(([, sets], i) => {
    const weId = weIds[i]!;
    for (let k = 1; k < sets.length; k++) addSet(db, weId);
    const rows = getWorkoutDetail(db, id)!.exercises[i]!.sets;
    sets.forEach((spec, k) => {
      const row = rows[k]!;
      updateSet(db, row.id, { weight: spec.weight ?? null, reps: spec.reps ?? 5, setType: spec.type ?? 'normal' });
      if (spec.done !== false) toggleSetCompleted(db, row.id);
    });
  });
  if (finish) finishWorkout(db, id, startedAt + 3_600_000);
  return id;
}

describe('listFinishedWorkouts', () => {
  it('lista solo sesiones terminadas, de la más reciente a la más antigua, con totales', () => {
    const a = logWorkout('A', 1000, [
      [
        'squat_barbell',
        [
          { weight: 60, reps: 10, type: 'warmup' },
          { weight: 100, reps: 5 },
          { weight: 105, reps: 3 },
        ],
      ],
      ['pull_up', [{ weight: null, reps: 10 }]],
    ]);
    const b = logWorkout('B', 5000, [['bench_press_barbell', [{ weight: 80, reps: 8 }]]]);
    logWorkout('En curso', 9000, [['leg_press', [{ weight: 200, reps: 10 }]]], false);

    const list = listFinishedWorkouts(db);
    expect(list.map((i) => i.workout.id)).toEqual([b, a]);

    const itemA = list[1]!;
    expect(itemA.volumeKg).toBe(100 * 5 + 105 * 3); // el calentamiento no cuenta
    expect(itemA.setCount).toBe(4);
    expect(itemA.exercises.map((e) => [e.exercise.builtinKey, e.setCount])).toEqual([
      ['squat_barbell', 3],
      ['pull_up', 1],
    ]);
    expect(itemA.exercises[0]!.bestSet).toMatchObject({ weight: 105, reps: 3 });
  });

  it('mejor serie: a igual peso gana la de más reps', () => {
    logWorkout('A', 0, [
      [
        'bench_press_barbell',
        [
          { weight: 80, reps: 6 },
          { weight: 80, reps: 8 },
          { weight: 70, reps: 12 },
        ],
      ],
    ]);
    expect(listFinishedWorkouts(db)[0]!.exercises[0]!.bestSet).toMatchObject({ weight: 80, reps: 8 });
  });

  it('vacío si no hay sesiones', () => {
    expect(listFinishedWorkouts(db)).toEqual([]);
  });
});

describe('edición de sesiones pasadas', () => {
  it('restaurar la copia deshace todos los cambios', () => {
    const id = logWorkout('Original', 0, [['squat_barbell', [{ weight: 100, reps: 5 }, { weight: 100, reps: 5 }]]]);
    const before = getWorkoutDetail(db, id)!;
    const snap = snapshotWorkout(db, id)!;

    renameWorkout(db, id, 'Cambiado');
    updateSet(db, before.exercises[0]!.sets[0]!.id, { weight: 999 });
    addExercisesToWorkout(db, id, [ex.leg_press!]);
    updateWorkoutTimes(db, id, 50_000, 60);

    restoreWorkout(db, snap);
    expect(getWorkoutDetail(db, id)).toEqual(before);
  });

  it('al guardar descarta series sin completar y ejercicios vacíos', () => {
    const id = logWorkout('A', 0, [['squat_barbell', [{ weight: 100, reps: 5 }]]]);
    const [press] = addExercisesToWorkout(db, id, [ex.overhead_press_barbell!]); // queda con 1 serie vacía
    addSet(db, getWorkoutDetail(db, id)!.exercises[0]!.workoutExercise.id); // serie nueva sin completar
    expect(finalizeEditedWorkout(db, id)).toEqual({ ok: true, discardedSets: 2 });

    const d = getWorkoutDetail(db, id)!;
    expect(d.exercises).toHaveLength(1);
    expect(d.exercises[0]!.sets).toHaveLength(1);
    expect(d.exercises.some((e) => e.workoutExercise.id === press)).toBe(false);
    expect(d.workout.finishedAt).not.toBeNull(); // sigue terminada
  });

  it('no guarda si no queda ninguna serie completada', () => {
    const id = logWorkout('A', 0, [['squat_barbell', [{ weight: 100, reps: 5 }]]]);
    const set = getWorkoutDetail(db, id)!.exercises[0]!.sets[0]!;
    toggleSetCompleted(db, set.id); // desmarcar
    expect(finalizeEditedWorkout(db, id)).toEqual({ ok: false, reason: 'noCompletedSets' });
    expect(db.select().from(workoutSets).all()).toHaveLength(1); // no ha borrado nada
  });

  it('cambiar fecha y duración', () => {
    const id = logWorkout('A', 0, [['squat_barbell', [{ weight: 100, reps: 5 }]]]);
    updateWorkoutTimes(db, id, 1_000_000, 45 * 60);
    expect(getWorkoutDetail(db, id)!.workout).toMatchObject({ startedAt: 1_000_000, finishedAt: 1_000_000 + 2_700_000 });
    expect(() => updateWorkoutTimes(db, id, 0, 0)).toThrow();
    expect(() => updateWorkoutTimes(db, id, 0, -5)).toThrow();
  });

  it('borrar elimina la sesión y su contenido', () => {
    const id = logWorkout('A', 0, [['squat_barbell', [{ weight: 100, reps: 5 }]]]);
    deleteWorkout(db, id);
    expect(listFinishedWorkouts(db)).toEqual([]);
    expect(db.select().from(workoutSets).all()).toHaveLength(0);
  });
});
