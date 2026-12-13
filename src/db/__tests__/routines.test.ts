import { listExercisesQuery } from '../repositories/exercises';
import {
  RoutineSetValidationException,
  addExercisesToRoutine,
  addRoutineSet,
  createRoutine,
  deleteRoutine,
  deleteRoutineSet,
  getRoutineDetail,
  listRoutines,
  moveRoutineExercise,
  removeRoutineExercise,
  renameRoutine,
  restoreRoutine,
  saveWorkoutAsRoutine,
  setRoutineExerciseRest,
  snapshotRoutine,
  startWorkoutFromRoutine,
  updateRoutineSet,
} from '../repositories/routines';
import {
  addExercisesToWorkout,
  addSet,
  finishWorkout,
  getActiveWorkout,
  getWorkoutDetail,
  setWorkoutExerciseRest,
  startEmptyWorkout,
  toggleSetCompleted,
  updateSet,
} from '../repositories/workouts';
import { workouts } from '../schema';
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
  const d = getRoutineDetail(db, id);
  if (!d) throw new Error('routine not found');
  return d;
}

/** Rutina "Pierna": sentadilla 1 calentamiento + 3×5 a 100 kg (descanso 3 min) y prensa 1×10. */
function legDay() {
  const id = createRoutine(db, '  Pierna  ');
  const [squat, press] = addExercisesToRoutine(db, id, [ex.squat_barbell!, ex.leg_press!]);
  const first = detail(id).exercises[0]!.sets[0]!.id;
  updateRoutineSet(db, first, { setType: 'warmup', targetWeight: 60, targetReps: 8 });
  const s2 = addRoutineSet(db, squat!);
  updateRoutineSet(db, s2, { targetWeight: 100, targetReps: 5 });
  addRoutineSet(db, squat!);
  addRoutineSet(db, squat!);
  setRoutineExerciseRest(db, squat!, 180);
  updateRoutineSet(db, detail(id).exercises[1]!.sets[0]!.id, { targetWeight: 200, targetReps: 10 });
  return { id, squat: squat!, press: press! };
}

describe('rutinas', () => {
  it('crea, renombra y lista en orden de creación', () => {
    const a = createRoutine(db, ' Torso ');
    const b = createRoutine(db, '');
    renameRoutine(db, b, 'Pierna');
    renameRoutine(db, b, '   '); // ignorado
    expect(listRoutines(db).map((r) => r.routine.name)).toEqual(['Torso', 'Pierna']);
    expect(detail(a).routine.name).toBe('Torso');
  });

  it('las series nuevas copian el objetivo de la anterior; tras un calentamiento, normal', () => {
    const { id } = legDay();
    const sets = detail(id).exercises[0]!.sets;
    expect(sets.map((s) => [s.setType, s.targetWeight, s.targetReps])).toEqual([
      ['warmup', 60, 8],
      ['normal', 100, 5],
      ['normal', 100, 5],
      ['normal', 100, 5],
    ]);
  });

  it('valida los objetivos', () => {
    const { id } = legDay();
    const s = detail(id).exercises[0]!.sets[0]!.id;
    expect(() => updateRoutineSet(db, s, { targetReps: -1 })).toThrow(RoutineSetValidationException);
    expect(() => updateRoutineSet(db, s, { targetWeight: 99999 })).toThrow(RoutineSetValidationException);
    expect(() => updateRoutineSet(db, s, { targetReps: null, targetWeight: null })).not.toThrow();
  });

  it('borrar series y ejercicios renumera; mover intercambia', () => {
    const { id, squat, press } = legDay();
    deleteRoutineSet(db, detail(id).exercises[0]!.sets[1]!.id);
    expect(detail(id).exercises[0]!.sets.map((s) => s.position)).toEqual([0, 1, 2]);
    moveRoutineExercise(db, press, -1);
    expect(detail(id).exercises.map((e) => e.routineExercise.id)).toEqual([press, squat]);
    removeRoutineExercise(db, press);
    expect(detail(id).exercises.map((e) => [e.routineExercise.id, e.routineExercise.position])).toEqual([[squat, 0]]);
  });
});

describe('empezar desde una rutina', () => {
  it('crea la sesión con ejercicios, descansos y series objetivo sin completar', () => {
    const { id } = legDay();
    const result = startWorkoutFromRoutine(db, id, 1000);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const w = getWorkoutDetail(db, result.workoutId)!;
    expect(w.workout).toMatchObject({ name: 'Pierna', routineId: id, startedAt: 1000, finishedAt: null });
    expect(w.exercises.map((e) => [e.exercise.builtinKey, e.workoutExercise.restSeconds, e.sets.length])).toEqual([
      ['squat_barbell', 180, 4],
      ['leg_press', null, 1],
    ]);
    expect(w.exercises[0]!.sets[1]).toMatchObject({ weight: 100, reps: 5, setType: 'normal', completed: false });
    expect(w.exercises[0]!.sets[0]!.setType).toBe('warmup');
  });

  it('no empieza si ya hay una sesión en curso', () => {
    const { id } = legDay();
    const active = startEmptyWorkout(db, 'Otra');
    expect(startWorkoutFromRoutine(db, id)).toEqual({ ok: false, reason: 'activeExists', workoutId: active });
  });

  it('rutina inexistente', () => {
    expect(startWorkoutFromRoutine(db, 'nope')).toEqual({ ok: false, reason: 'notFound' });
  });

  it('borrar la rutina conserva las sesiones hechas con ella', () => {
    const { id } = legDay();
    const r = startWorkoutFromRoutine(db, id);
    if (!r.ok) throw new Error();
    deleteRoutine(db, id);
    expect(getActiveWorkout(db)).toMatchObject({ id: r.workoutId, routineId: null });
    expect(listRoutines(db)).toEqual([]);
  });
});

describe('guardar sesión como rutina', () => {
  it('copia ejercicios, descansos y series completadas como objetivos', () => {
    const w = startEmptyWorkout(db, 'Empuje', 0);
    const [bench, ohp, dips] = addExercisesToWorkout(db, w, [ex.bench_press_barbell!, ex.overhead_press_barbell!, ex.chest_dip!]);
    setWorkoutExerciseRest(db, bench!, 150);
    addSet(db, bench!);
    const d = getWorkoutDetail(db, w)!;
    const [b0, b1] = d.exercises[0]!.sets;
    updateSet(db, b0!.id, { weight: 80, reps: 8, setType: 'warmup' });
    updateSet(db, b1!.id, { weight: 100, reps: 5, rpe: 9 });
    toggleSetCompleted(db, b0!.id);
    toggleSetCompleted(db, b1!.id);
    updateSet(db, d.exercises[1]!.sets[0]!.id, { weight: 50, reps: 5 }); // sin completar
    updateSet(db, d.exercises[2]!.sets[0]!.id, { reps: 12 });
    toggleSetCompleted(db, d.exercises[2]!.sets[0]!.id);
    finishWorkout(db, w, 1000);

    const routineId = saveWorkoutAsRoutine(db, w, 'Empuje A')!;
    const r = detail(routineId);
    expect(r.routine.name).toBe('Empuje A');
    // El press militar no tenía series completadas (y se descartó al terminar).
    expect(r.exercises.map((e) => [e.exercise.builtinKey, e.routineExercise.restSeconds])).toEqual([
      ['bench_press_barbell', 150],
      ['chest_dip', null],
    ]);
    expect(r.exercises[0]!.sets.map((s) => [s.setType, s.targetWeight, s.targetReps])).toEqual([
      ['warmup', 80, 8],
      ['normal', 100, 5],
    ]);
    expect(ohp).toBeDefined();
    expect(dips).toBeDefined();
  });
});

describe('edición con deshacer', () => {
  it('restaurar deja la rutina como estaba sin romper sus sesiones', () => {
    const { id, squat } = legDay();
    const r = startWorkoutFromRoutine(db, id);
    if (!r.ok) throw new Error();
    const before = detail(id);
    const snap = snapshotRoutine(db, id)!;

    renameRoutine(db, id, 'Otra cosa');
    removeRoutineExercise(db, squat);
    addExercisesToRoutine(db, id, [ex.leg_extension!]);

    restoreRoutine(db, snap);
    expect(detail(id)).toEqual(before);
    expect(db.select().from(workouts).get()?.routineId).toBe(id);
  });
});
