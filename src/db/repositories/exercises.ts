import { and, asc, eq, isNull, ne, sql } from 'drizzle-orm';

import { newId } from '@/lib/id';
import { normalizeForSearch } from '@/lib/search';

import {
  EQUIPMENT,
  LOG_TYPES,
  MUSCLE_GROUPS,
  exercises,
  type Equipment,
  type Exercise,
  type LogType,
  type MuscleGroup,
} from '../schema';
import type { AppDb } from '../types';

export const EXERCISE_NAME_MAX_LENGTH = 80;

export interface ExerciseInput {
  name: string;
  muscleGroup: MuscleGroup;
  equipment: Equipment;
  logType: LogType;
  notes?: string | null;
}

/** Códigos de error: la UI los traduce con t(`exerciseForm.errors.${code}`). */
export type ExerciseValidationError =
  | 'nameRequired'
  | 'nameTooLong'
  | 'nameDuplicate'
  | 'invalidMuscleGroup'
  | 'invalidEquipment'
  | 'invalidLogType';

export class ExerciseValidationException extends Error {
  constructor(public readonly code: ExerciseValidationError) {
    super(code);
    this.name = 'ExerciseValidationException';
  }
}

export class ExerciseNotEditableException extends Error {
  constructor() {
    super('Built-in exercises cannot be renamed or recategorized');
    this.name = 'ExerciseNotEditableException';
  }
}

// ---------- Consultas (se usan con useLiveQuery en la UI) ----------

export function listExercisesQuery(db: AppDb, opts: { includeArchived?: boolean } = {}) {
  const q = db.select().from(exercises);
  return (opts.includeArchived ? q : q.where(isNull(exercises.archivedAt))).orderBy(
    asc(exercises.name),
  );
}

export function getExerciseQuery(db: AppDb, id: string) {
  return db.select().from(exercises).where(eq(exercises.id, id)).limit(1);
}

export function getExercise(db: AppDb, id: string): Exercise | undefined {
  return getExerciseQuery(db, id).get();
}

// ---------- Validación ----------

/** Devuelve el input normalizado o lanza ExerciseValidationException. */
export function validateExerciseInput(
  db: AppDb,
  input: ExerciseInput,
  excludeId?: string,
): ExerciseInput {
  const name = input.name.trim().replace(/\s+/g, ' ');
  if (!name) throw new ExerciseValidationException('nameRequired');
  if (name.length > EXERCISE_NAME_MAX_LENGTH) throw new ExerciseValidationException('nameTooLong');
  if (!MUSCLE_GROUPS.includes(input.muscleGroup))
    throw new ExerciseValidationException('invalidMuscleGroup');
  if (!EQUIPMENT.includes(input.equipment)) throw new ExerciseValidationException('invalidEquipment');
  if (!LOG_TYPES.includes(input.logType)) throw new ExerciseValidationException('invalidLogType');

  // Duplicados: mismo nombre (sin tildes ni mayúsculas) entre los propios no archivados.
  const target = normalizeForSearch(name);
  const others = db
    .select({ id: exercises.id, name: exercises.name })
    .from(exercises)
    .where(
      and(
        eq(exercises.isCustom, true),
        isNull(exercises.archivedAt),
        excludeId ? ne(exercises.id, excludeId) : undefined,
      ),
    )
    .all();
  if (others.some((o) => normalizeForSearch(o.name) === target)) {
    throw new ExerciseValidationException('nameDuplicate');
  }

  const notes = input.notes?.trim() || null;
  return { ...input, name, notes };
}

// ---------- Mutaciones ----------

export function createCustomExercise(db: AppDb, input: ExerciseInput): string {
  const clean = validateExerciseInput(db, input);
  const id = newId();
  db.insert(exercises)
    .values({
      id,
      name: clean.name,
      muscleGroup: clean.muscleGroup,
      equipment: clean.equipment,
      logType: clean.logType,
      notes: clean.notes,
      isCustom: true,
    })
    .run();
  return id;
}

/**
 * Los ejercicios propios se editan por completo. En los incluidos solo se
 * pueden cambiar las notas (su nombre depende de la traducción).
 */
export function updateExercise(db: AppDb, id: string, input: ExerciseInput): void {
  const existing = getExercise(db, id);
  if (!existing) throw new Error(`Exercise ${id} not found`);

  if (!existing.isCustom) {
    const changedCore =
      input.muscleGroup !== existing.muscleGroup ||
      input.equipment !== existing.equipment ||
      input.logType !== existing.logType;
    if (changedCore) throw new ExerciseNotEditableException();
    updateExerciseNotes(db, id, input.notes ?? null);
    return;
  }

  const clean = validateExerciseInput(db, input, id);
  db.update(exercises)
    .set({
      name: clean.name,
      muscleGroup: clean.muscleGroup,
      equipment: clean.equipment,
      logType: clean.logType,
      notes: clean.notes,
      updatedAt: sql`(unixepoch('subsec') * 1000)`,
    })
    .where(eq(exercises.id, id))
    .run();
}

export function updateExerciseNotes(db: AppDb, id: string, notes: string | null): void {
  db.update(exercises)
    .set({ notes: notes?.trim() || null, updatedAt: sql`(unixepoch('subsec') * 1000)` })
    .where(eq(exercises.id, id))
    .run();
}

/** Archivar oculta el ejercicio de la biblioteca sin borrar su historial. */
export function archiveExercise(db: AppDb, id: string, now: number = Date.now()): void {
  db.update(exercises).set({ archivedAt: now }).where(eq(exercises.id, id)).run();
}

export function unarchiveExercise(db: AppDb, id: string): void {
  db.update(exercises).set({ archivedAt: null }).where(eq(exercises.id, id)).run();
}
