import {
  ExerciseNotEditableException,
  ExerciseValidationException,
  archiveExercise,
  createCustomExercise,
  getExercise,
  listExercisesQuery,
  unarchiveExercise,
  updateExercise,
  type ExerciseInput,
} from '../repositories/exercises';
import { SEED_VERSION, seedBuiltinExercises } from '../seed';
import { BUILTIN_EXERCISES } from '../seed/exercises';
import { getSetting, setSetting } from '../repositories/settings';
import type { AppDb } from '../types';
import { createTestDb } from '@/test/testDb';

// eslint-disable-next-line @typescript-eslint/no-require-imports -- jest.mock no permite imports externos
jest.mock('@/lib/id', () => ({ newId: () => require('node:crypto').randomUUID() }));

const base: ExerciseInput = {
  name: 'Press inclinado en máquina',
  muscleGroup: 'chest',
  equipment: 'machine',
  logType: 'weight_reps',
};

function expectValidationError(fn: () => unknown, code: string) {
  try {
    fn();
  } catch (e) {
    expect(e).toBeInstanceOf(ExerciseValidationException);
    expect((e as ExerciseValidationException).code).toBe(code);
    return;
  }
  throw new Error(`Expected validation error ${code}`);
}

describe('seed', () => {
  it('inserta todos los ejercicios incluidos y es idempotente', () => {
    const db = createTestDb();
    seedBuiltinExercises(db);
    seedBuiltinExercises(db);
    const all = listExercisesQuery(db).all();
    expect(all).toHaveLength(BUILTIN_EXERCISES.length);
    expect(all.every((e) => !e.isCustom && e.builtinKey)).toBe(true);
    expect(getSetting(db, 'seed_version')).toBe(String(SEED_VERSION));
  });

  it('las claves de los incluidos son únicas', () => {
    const keys = BUILTIN_EXERCISES.map((e) => e.key);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('no pisa notas ni archivados al volver a sembrar', () => {
    const db = createTestDb();
    seedBuiltinExercises(db);
    const bench = listExercisesQuery(db).all().find((e) => e.builtinKey === 'bench_press_barbell')!;
    updateExercise(db, bench.id, { ...bench, notes: 'agarre 81 cm' });
    archiveExercise(db, bench.id, 123);
    // Forzamos una re-siembra como si se hubiera subido SEED_VERSION.
    setSetting(db, 'seed_version', '0');
    seedBuiltinExercises(db);
    const after = getExercise(db, bench.id)!;
    expect(after.notes).toBe('agarre 81 cm');
    expect(after.archivedAt).toBe(123);
  });
});

describe('ejercicios propios', () => {
  let db: AppDb;
  beforeEach(() => {
    db = createTestDb();
    seedBuiltinExercises(db);
  });

  it('crea un ejercicio propio normalizando nombre y notas', () => {
    const id = createCustomExercise(db, { ...base, name: '  Press   inclinado  ', notes: '   ' });
    const ex = getExercise(db, id)!;
    expect(ex.name).toBe('Press inclinado');
    expect(ex.notes).toBeNull();
    expect(ex.isCustom).toBe(true);
    expect(ex.builtinKey).toBeNull();
  });

  it('rechaza nombres vacíos, demasiado largos y categorías inválidas', () => {
    expectValidationError(() => createCustomExercise(db, { ...base, name: '   ' }), 'nameRequired');
    expectValidationError(() => createCustomExercise(db, { ...base, name: 'x'.repeat(81) }), 'nameTooLong');
    expectValidationError(
      () => createCustomExercise(db, { ...base, muscleGroup: 'neck' as never }),
      'invalidMuscleGroup',
    );
  });

  it('rechaza duplicados ignorando tildes y mayúsculas, pero no al editarse a sí mismo', () => {
    const id = createCustomExercise(db, base);
    expectValidationError(
      () => createCustomExercise(db, { ...base, name: 'PRESS INCLINADO EN MAQUINA' }),
      'nameDuplicate',
    );
    expect(() => updateExercise(db, id, { ...base, notes: 'asiento 4' })).not.toThrow();
    expect(getExercise(db, id)!.notes).toBe('asiento 4');
  });

  it('un archivado libera el nombre para uno nuevo', () => {
    const id = createCustomExercise(db, base);
    archiveExercise(db, id);
    expect(() => createCustomExercise(db, base)).not.toThrow();
  });

  it('archivar oculta de la lista por defecto y restaurar lo devuelve', () => {
    const id = createCustomExercise(db, base);
    const total = BUILTIN_EXERCISES.length + 1;
    archiveExercise(db, id);
    expect(listExercisesQuery(db).all()).toHaveLength(total - 1);
    expect(listExercisesQuery(db, { includeArchived: true }).all()).toHaveLength(total);
    unarchiveExercise(db, id);
    expect(listExercisesQuery(db).all()).toHaveLength(total);
  });

  it('en los incluidos solo se pueden editar las notas', () => {
    const squat = listExercisesQuery(db).all().find((e) => e.builtinKey === 'squat_barbell')!;
    expect(() => updateExercise(db, squat.id, { ...squat, equipment: 'machine' })).toThrow(
      ExerciseNotEditableException,
    );
    updateExercise(db, squat.id, { ...squat, name: 'otro nombre', notes: 'barra baja' });
    const after = getExercise(db, squat.id)!;
    expect(after.notes).toBe('barra baja');
    expect(after.name).toBe('Squat (Barbell)'); // el nombre no cambia
  });
});
