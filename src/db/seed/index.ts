import { getSetting, setSetting } from '../repositories/settings';
import { exercises } from '../schema';
import type { AppDb } from '../types';
import { BUILTIN_EXERCISES } from './exercises';
import { newId } from '@/lib/id';

/** Súbelo cada vez que añadas ejercicios a BUILTIN_EXERCISES. */
export const SEED_VERSION = 1;
const SEED_VERSION_KEY = 'seed_version';

/**
 * Inserta los ejercicios incluidos que falten. Es idempotente: los que ya
 * existen (por builtin_key) no se tocan, para respetar notas o archivados.
 */
export function seedBuiltinExercises(db: AppDb): void {
  const current = Number(getSetting(db, SEED_VERSION_KEY) ?? 0);
  if (current >= SEED_VERSION) return;

  db.transaction((tx) => {
    for (const ex of BUILTIN_EXERCISES) {
      tx.insert(exercises)
        .values({
          id: newId(),
          builtinKey: ex.key,
          name: ex.name,
          muscleGroup: ex.muscleGroup,
          equipment: ex.equipment,
          logType: ex.logType ?? 'weight_reps',
          isCustom: false,
        })
        .onConflictDoNothing({ target: exercises.builtinKey })
        .run();
    }
    setSetting(tx as unknown as AppDb, SEED_VERSION_KEY, String(SEED_VERSION));
  });
}
