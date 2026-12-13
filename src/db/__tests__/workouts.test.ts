import { listExercisesQuery } from '../repositories/exercises';
import {
  SetValidationException,
  addExercisesToWorkout,
  addSet,
  cancelWorkout,
  countIncompleteSets,
  deleteSet,
  finishWorkout,
  getActiveWorkout,
  getWorkoutDetail,
  moveWorkoutExercise,
  removeWorkoutExercise,
  renameWorkout,
  setWorkoutExerciseRest,
  startEmptyWorkout,
  toggleSetCompleted,
  updateSet,
} from '../repositories/workouts';
import { workoutSets, workouts } from '../schema';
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

function detail(id: string) {
  const d = getWorkoutDetail(db, id);
  if (!d) throw new Error('workout not found');
  return d;
}

describe('sesión activa', () => {
  it('solo hay una sesión activa: empezar otra devuelve la existente', () => {
    const a = startEmptyWorkout(db, 'Mañana', 1000);
    const b = startEmptyWorkout(db, 'Tarde', 2000);
    expect(b).toBe(a);
    expect(getActiveWorkout(db)?.name).toBe('Mañana');
  });

  it('la sesión activa se recupera tal cual (simula cerrar y abrir la app)', () => {
    const id = startEmptyWorkout(db, 'Pierna', 1000);
    const [we] = addExercisesToWorkout(db, id, [ex.squat_barbell!]);
    const setId = detail(id).exercises[0]!.sets[0]!.id;
    updateSet(db, setId, { weight: 100, reps: 5 });
    toggleSetCompleted(db, setId, 5000);

    const recovered = getActiveWorkout(db)!;
    const d = detail(recovered.id);
    expect(d.exercises[0]!.workoutExercise.id).toBe(we);
    expect(d.exercises[0]!.sets[0]).toMatchObject({ weight: 100, reps: 5, completed: true, completedAt: 5000 });
  });

  it('renombrar ignora nombres vacíos', () => {
    const id = startEmptyWorkout(db, 'A');
    renameWorkout(db, id, '   ');
    expect(detail(id).workout.name).toBe('A');
    renameWorkout(db, id, ' Torso ');
    expect(detail(id).workout.name).toBe('Torso');
  });
});

describe('ejercicios en la sesión', () => {
  it('añade ejercicios en orden, cada uno con una serie vacía', () => {
    const id = startEmptyWorkout(db, 'W');
    addExercisesToWorkout(db, id, [ex.bench_press_barbell!, ex.pull_up!]);
    addExercisesToWorkout(db, id, [ex.plank!]);
    const d = detail(id);
    expect(d.exercises.map((e) => e.exercise.builtinKey)).toEqual(['bench_press_barbell', 'pull_up', 'plank']);
    expect(d.exercises.map((e) => e.workoutExercise.position)).toEqual([0, 1, 2]);
    expect(d.exercises.every((e) => e.sets.length === 1 && !e.sets[0]!.completed)).toBe(true);
  });

  it('quitar y mover mantienen posiciones consecutivas', () => {
    const id = startEmptyWorkout(db, 'W');
    const [a, b, c] = addExercisesToWorkout(db, id, [ex.squat_barbell!, ex.leg_press!, ex.leg_extension!]);
    moveWorkoutExercise(db, c!, -1);
    expect(detail(id).exercises.map((e) => e.workoutExercise.id)).toEqual([a, c, b]);
    moveWorkoutExercise(db, a!, -1); // ya es el primero: no hace nada
    removeWorkoutExercise(db, a!);
    const d = detail(id);
    expect(d.exercises.map((e) => e.workoutExercise.id)).toEqual([c, b]);
    expect(d.exercises.map((e) => e.workoutExercise.position)).toEqual([0, 1]);
  });
});

describe('series', () => {
  function setup() {
    const id = startEmptyWorkout(db, 'W');
    const [we] = addExercisesToWorkout(db, id, [ex.bench_press_barbell!]);
    return { id, we: we! };
  }

  it('una serie nueva copia peso/reps/tipo de la anterior, sin RPE ni completar', () => {
    const { id, we } = setup();
    const first = detail(id).exercises[0]!.sets[0]!.id;
    updateSet(db, first, { weight: 80, reps: 8, rpe: 8.5, setType: 'failure' });
    toggleSetCompleted(db, first);
    addSet(db, we);
    const second = detail(id).exercises[0]!.sets[1]!;
    expect(second).toMatchObject({ position: 1, weight: 80, reps: 8, rpe: null, setType: 'failure', completed: false });
  });

  it('tras un calentamiento la serie nueva es normal', () => {
    const { id, we } = setup();
    updateSet(db, detail(id).exercises[0]!.sets[0]!.id, { setType: 'warmup', weight: 40, reps: 10 });
    addSet(db, we);
    expect(detail(id).exercises[0]!.sets[1]!.setType).toBe('normal');
  });

  it('valida los valores', () => {
    const { id } = setup();
    const s = detail(id).exercises[0]!.sets[0]!.id;
    expect(() => updateSet(db, s, { reps: -1 })).toThrow(SetValidationException);
    expect(() => updateSet(db, s, { reps: 2.5 })).toThrow(SetValidationException);
    expect(() => updateSet(db, s, { weight: 5000 })).toThrow(SetValidationException);
    expect(() => updateSet(db, s, { rpe: 7.3 })).toThrow(SetValidationException);
    expect(() => updateSet(db, s, { rpe: 5 })).toThrow(SetValidationException);
    expect(() => updateSet(db, s, { rpe: 9.5, weight: 0, reps: 0 })).not.toThrow();
    expect(() => updateSet(db, s, { rpe: null, weight: null })).not.toThrow();
  });

  it('no deja completar una serie sin reps; peso vacío sí vale (peso corporal)', () => {
    const { id } = setup();
    const s = detail(id).exercises[0]!.sets[0]!.id;
    expect(toggleSetCompleted(db, s)).toEqual({ ok: false, reason: 'missingValues' });
    updateSet(db, s, { reps: 10 });
    expect(toggleSetCompleted(db, s, 42)).toEqual({ ok: true, completed: true });
    expect(toggleSetCompleted(db, s)).toEqual({ ok: true, completed: false });
    expect(detail(id).exercises[0]!.sets[0]!.completedAt).toBeNull();
  });

  it('en ejercicios por tiempo exige duración', () => {
    const id = startEmptyWorkout(db, 'W');
    addExercisesToWorkout(db, id, [ex.plank!]);
    const s = detail(id).exercises[0]!.sets[0]!.id;
    updateSet(db, s, { reps: 1 });
    expect(toggleSetCompleted(db, s).ok).toBe(false);
    updateSet(db, s, { durationSeconds: 60 });
    expect(toggleSetCompleted(db, s).ok).toBe(true);
  });

  it('borrar una serie renumera las demás', () => {
    const { id, we } = setup();
    addSet(db, we);
    addSet(db, we);
    const [s0, s1, s2] = detail(id).exercises[0]!.sets;
    deleteSet(db, s1!.id);
    const sets = detail(id).exercises[0]!.sets;
    expect(sets.map((s) => s.id)).toEqual([s0!.id, s2!.id]);
    expect(sets.map((s) => s.position)).toEqual([0, 1]);
  });
});

describe('terminar y cancelar', () => {
  it('no termina si no hay ninguna serie completada', () => {
    const id = startEmptyWorkout(db, 'W');
    addExercisesToWorkout(db, id, [ex.squat_barbell!]);
    expect(finishWorkout(db, id)).toEqual({ ok: false, reason: 'noCompletedSets' });
    expect(getActiveWorkout(db)?.id).toBe(id);
  });

  it('descarta series sin completar y ejercicios vacíos, y cierra la sesión', () => {
    const id = startEmptyWorkout(db, 'W', 0);
    const [squat, press, curl] = addExercisesToWorkout(db, id, [
      ex.squat_barbell!,
      ex.overhead_press_barbell!,
      ex.bicep_curl_barbell!,
    ]);
    addSet(db, squat!);
    addSet(db, curl!);
    const d = detail(id);
    const [sq0, sq1] = d.exercises[0]!.sets;
    const [, cu1] = d.exercises[2]!.sets;
    updateSet(db, sq1!.id, { weight: 100, reps: 5 });
    toggleSetCompleted(db, sq1!.id);
    updateSet(db, cu1!.id, { weight: 30, reps: 12 });
    toggleSetCompleted(db, cu1!.id);

    expect(countIncompleteSets(db, id)).toEqual({ completed: 2, incomplete: 3 });
    expect(finishWorkout(db, id, 3_600_000)).toEqual({ ok: true, discardedSets: 3 });

    const after = detail(id);
    expect(after.workout.finishedAt).toBe(3_600_000);
    expect(getActiveWorkout(db)).toBeUndefined();
    // El press (sin series completadas) desaparece; quedan 2 ejercicios en posiciones 0 y 1.
    expect(after.exercises.map((e) => e.workoutExercise.id)).toEqual([squat, curl]);
    expect(after.exercises.map((e) => e.workoutExercise.position)).toEqual([0, 1]);
    expect(after.exercises.every((e) => e.sets.length === 1 && e.sets[0]!.position === 0)).toBe(true);
    expect(after.exercises[0]!.sets[0]!.id).toBe(sq1!.id);
    expect(after.exercises.some((e) => e.workoutExercise.id === press)).toBe(false);
    expect(sq0).toBeDefined();
  });

  it('cancelar borra la sesión con todos sus ejercicios y series', () => {
    const id = startEmptyWorkout(db, 'W');
    addExercisesToWorkout(db, id, [ex.squat_barbell!, ex.leg_press!]);
    cancelWorkout(db, id);
    expect(db.select().from(workouts).all()).toHaveLength(0);
    expect(db.select().from(workoutSets).all()).toHaveLength(0);
    expect(getActiveWorkout(db)).toBeUndefined();
  });

  it('tras terminar se puede empezar una sesión nueva', () => {
    const id = startEmptyWorkout(db, 'A');
    addExercisesToWorkout(db, id, [ex.squat_barbell!]);
    const s = detail(id).exercises[0]!.sets[0]!.id;
    updateSet(db, s, { reps: 5 });
    toggleSetCompleted(db, s);
    finishWorkout(db, id);
    expect(startEmptyWorkout(db, 'B')).not.toBe(id);
  });
});

describe('descanso por ejercicio', () => {
  function completeAll(id: string) {
    for (const e of detail(id).exercises)
      for (const s of e.sets) {
        updateSet(db, s.id, { reps: 5 });
        toggleSetCompleted(db, s.id);
      }
  }

  it('por defecto es null (usar el valor general)', () => {
    const id = startEmptyWorkout(db, 'W');
    addExercisesToWorkout(db, id, [ex.squat_barbell!]);
    expect(detail(id).exercises[0]!.workoutExercise.restSeconds).toBeNull();
  });

  it('se recuerda el último descanso usado con ese ejercicio', () => {
    const a = startEmptyWorkout(db, 'A', 1000);
    const [squat, bench] = addExercisesToWorkout(db, a, [ex.squat_barbell!, ex.bench_press_barbell!]);
    setWorkoutExerciseRest(db, squat!, 180);
    setWorkoutExerciseRest(db, bench!, 0);
    completeAll(a);
    finishWorkout(db, a, 2000);

    const b = startEmptyWorkout(db, 'B', 3000);
    addExercisesToWorkout(db, b, [ex.squat_barbell!, ex.bench_press_barbell!, ex.leg_press!]);
    expect(detail(b).exercises.map((e) => e.workoutExercise.restSeconds)).toEqual([180, 0, null]);
  });

  it('valida el valor', () => {
    const id = startEmptyWorkout(db, 'W');
    const [we] = addExercisesToWorkout(db, id, [ex.squat_barbell!]);
    expect(() => setWorkoutExerciseRest(db, we!, -1)).toThrow();
    expect(() => setWorkoutExerciseRest(db, we!, 1.5)).toThrow();
    setWorkoutExerciseRest(db, we!, null);
    expect(detail(id).exercises[0]!.workoutExercise.restSeconds).toBeNull();
  });
});
