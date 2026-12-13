/**
 * Esquema completo de la app.
 *
 * Convenciones:
 * - IDs: UUID en texto (generados en la app, ver src/lib/id.ts).
 * - Fechas: epoch en milisegundos (INTEGER).
 * - Pesos: SIEMPRE en kg (REAL). La conversión a lb ocurre solo en la UI.
 * - Booleanos: INTEGER 0/1 (modo boolean de Drizzle).
 */
import { sql } from 'drizzle-orm';
import { index, integer, real, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';

export const MUSCLE_GROUPS = [
  'chest',
  'back',
  'shoulders',
  'biceps',
  'triceps',
  'forearms',
  'quads',
  'hamstrings',
  'glutes',
  'calves',
  'core',
  'full_body',
  'cardio',
  'other',
] as const;
export type MuscleGroup = (typeof MUSCLE_GROUPS)[number];

export const EQUIPMENT = [
  'barbell',
  'dumbbell',
  'machine',
  'cable',
  'bodyweight',
  'kettlebell',
  'band',
  'smith_machine',
  'ez_bar',
  'other',
] as const;
export type Equipment = (typeof EQUIPMENT)[number];

/** Qué campos se registran en cada serie del ejercicio. */
export const LOG_TYPES = ['weight_reps', 'reps', 'time', 'weight_time'] as const;
export type LogType = (typeof LOG_TYPES)[number];

export const SET_TYPES = ['normal', 'warmup', 'drop', 'failure'] as const;
export type SetType = (typeof SET_TYPES)[number];

const now = sql`(unixepoch('subsec') * 1000)`;

export const exercises = sqliteTable(
  'exercises',
  {
    id: text('id').primaryKey(),
    /**
     * Clave estable de los ejercicios incluidos de serie (p. ej. "bench_press_barbell").
     * Se usa para traducir el nombre con i18n. NULL en ejercicios propios.
     */
    builtinKey: text('builtin_key'),
    /** Nombre escrito por el usuario (propios) o nombre de respaldo en inglés (incluidos). */
    name: text('name').notNull(),
    muscleGroup: text('muscle_group', { enum: MUSCLE_GROUPS }).notNull(),
    equipment: text('equipment', { enum: EQUIPMENT }).notNull(),
    logType: text('log_type', { enum: LOG_TYPES }).notNull().default('weight_reps'),
    isCustom: integer('is_custom', { mode: 'boolean' }).notNull().default(false),
    notes: text('notes'),
    /** Archivado = oculto en la biblioteca, pero el historial sigue intacto. */
    archivedAt: integer('archived_at'),
    createdAt: integer('created_at').notNull().default(now),
    updatedAt: integer('updated_at').notNull().default(now),
  },
  (t) => [uniqueIndex('exercises_builtin_key_idx').on(t.builtinKey)],
);

export const routines = sqliteTable('routines', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  notes: text('notes'),
  sortOrder: integer('sort_order').notNull().default(0),
  createdAt: integer('created_at').notNull().default(now),
  updatedAt: integer('updated_at').notNull().default(now),
});

export const routineExercises = sqliteTable(
  'routine_exercises',
  {
    id: text('id').primaryKey(),
    routineId: text('routine_id')
      .notNull()
      .references(() => routines.id, { onDelete: 'cascade' }),
    exerciseId: text('exercise_id')
      .notNull()
      .references(() => exercises.id, { onDelete: 'restrict' }),
    position: integer('position').notNull(),
    /** Descanso específico de este ejercicio; NULL = usar el valor por defecto. */
    restSeconds: integer('rest_seconds'),
    notes: text('notes'),
  },
  (t) => [index('routine_exercises_routine_idx').on(t.routineId)],
);

export const routineSets = sqliteTable(
  'routine_sets',
  {
    id: text('id').primaryKey(),
    routineExerciseId: text('routine_exercise_id')
      .notNull()
      .references(() => routineExercises.id, { onDelete: 'cascade' }),
    position: integer('position').notNull(),
    setType: text('set_type', { enum: SET_TYPES }).notNull().default('normal'),
    targetWeight: real('target_weight'),
    targetReps: integer('target_reps'),
    targetDurationSeconds: integer('target_duration_seconds'),
  },
  (t) => [index('routine_sets_routine_exercise_idx').on(t.routineExerciseId)],
);

export const workouts = sqliteTable(
  'workouts',
  {
    id: text('id').primaryKey(),
    routineId: text('routine_id').references(() => routines.id, { onDelete: 'set null' }),
    name: text('name').notNull(),
    startedAt: integer('started_at').notNull(),
    /** NULL mientras la sesión está en curso: permite recuperarla si la app se cierra. */
    finishedAt: integer('finished_at'),
    notes: text('notes'),
  },
  (t) => [index('workouts_finished_at_idx').on(t.finishedAt)],
);

export const workoutExercises = sqliteTable(
  'workout_exercises',
  {
    id: text('id').primaryKey(),
    workoutId: text('workout_id')
      .notNull()
      .references(() => workouts.id, { onDelete: 'cascade' }),
    exerciseId: text('exercise_id')
      .notNull()
      .references(() => exercises.id, { onDelete: 'restrict' }),
    position: integer('position').notNull(),
    restSeconds: integer('rest_seconds'),
    notes: text('notes'),
  },
  (t) => [
    index('workout_exercises_workout_idx').on(t.workoutId),
    index('workout_exercises_exercise_idx').on(t.exerciseId),
  ],
);

export const workoutSets = sqliteTable(
  'workout_sets',
  {
    id: text('id').primaryKey(),
    workoutExerciseId: text('workout_exercise_id')
      .notNull()
      .references(() => workoutExercises.id, { onDelete: 'cascade' }),
    position: integer('position').notNull(),
    setType: text('set_type', { enum: SET_TYPES }).notNull().default('normal'),
    /** kg */
    weight: real('weight'),
    reps: integer('reps'),
    durationSeconds: integer('duration_seconds'),
    /** 6.0–10.0 en pasos de 0.5 */
    rpe: real('rpe'),
    completed: integer('completed', { mode: 'boolean' }).notNull().default(false),
    completedAt: integer('completed_at'),
  },
  (t) => [index('workout_sets_workout_exercise_idx').on(t.workoutExerciseId)],
);

export const settings = sqliteTable('settings', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
});

export type Exercise = typeof exercises.$inferSelect;
export type NewExercise = typeof exercises.$inferInsert;
export type Routine = typeof routines.$inferSelect;
export type RoutineExercise = typeof routineExercises.$inferSelect;
export type RoutineSet = typeof routineSets.$inferSelect;
export type Workout = typeof workouts.$inferSelect;
export type WorkoutExercise = typeof workoutExercises.$inferSelect;
export type WorkoutSet = typeof workoutSets.$inferSelect;
