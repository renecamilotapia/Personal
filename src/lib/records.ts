import type { LogType, WorkoutSet } from '@/db/schema';

import { formatDuration } from './duration';
import { formatWeight, type WeightUnit } from './units';

/**
 * Récords personales. Se calculan siempre a partir del historial (nunca se
 * guardan), así que editar o borrar sesiones los deja correctos solos.
 *
 * Solo cuentan series completadas que no son calentamiento.
 */

export const RECORD_KINDS = [
  'estimated1RM',
  'maxWeight',
  'bestSetVolume',
  'maxSessionVolume',
  'maxReps',
  'maxSessionReps',
  'maxDuration',
] as const;
export type RecordKind = (typeof RECORD_KINDS)[number];

/** 1RM estimado: solo con series de hasta 12 reps (más allá la fórmula no es fiable). */
export const MAX_REPS_FOR_1RM = 12;

export type RecordSet = Pick<WorkoutSet, 'weight' | 'reps' | 'durationSeconds' | 'setType' | 'completed'>;

export interface SessionInput {
  workoutId: string;
  startedAt: number;
  sets: readonly RecordSet[];
}

export interface RecordValue {
  value: number;
  workoutId: string;
  startedAt: number;
  /** Serie que marca el récord (no aplica a los de sesión). */
  set?: Pick<WorkoutSet, 'weight' | 'reps' | 'durationSeconds'>;
}

export interface RepRecord {
  reps: number;
  weight: number;
  workoutId: string;
  startedAt: number;
}

export type ExerciseRecords = Partial<Record<RecordKind, RecordValue>> & {
  /** Para cada nº de reps (1–12): el mayor peso movido con al menos esas reps. */
  repRecords: RepRecord[];
};

/** Fórmula de Epley. Con 1 rep es el propio peso. */
export function estimate1RM(weight: number, reps: number): number {
  if (!(weight > 0) || !(reps > 0) || reps > MAX_REPS_FOR_1RM) return 0;
  return reps === 1 ? weight : weight * (1 + reps / 30);
}

/** Qué récords tienen sentido para cada tipo de ejercicio (y en qué orden mostrarlos). */
export function relevantRecordKinds(logType: LogType): RecordKind[] {
  switch (logType) {
    case 'weight_reps':
      return ['estimated1RM', 'maxWeight', 'bestSetVolume', 'maxSessionVolume'];
    case 'reps':
      return ['maxReps', 'maxSessionReps'];
    case 'time':
      return ['maxDuration'];
    case 'weight_time':
      return ['maxWeight', 'maxDuration'];
  }
}

function counts(s: RecordSet): boolean {
  return s.completed && s.setType !== 'warmup';
}

/**
 * Recorre las sesiones de la más antigua a la más reciente. Ante un empate se
 * queda el primero que lo consiguió (un empate no es un récord nuevo).
 */
export function computeRecords(sessions: readonly SessionInput[]): ExerciseRecords {
  const ordered = [...sessions].sort((a, b) => a.startedAt - b.startedAt);
  const rec: ExerciseRecords = { repRecords: [] };
  const repBest = new Map<number, RepRecord>();

  const consider = (kind: RecordKind, value: number, session: SessionInput, set?: RecordSet) => {
    if (!(value > 0)) return;
    const current = rec[kind];
    // maxWeight: a igual peso, gana la serie con más reps.
    const tieBreak =
      kind === 'maxWeight' && current && value === current.value && (set?.reps ?? 0) > (current.set?.reps ?? 0);
    if (!current || value > current.value || tieBreak) {
      rec[kind] = {
        value,
        workoutId: session.workoutId,
        startedAt: session.startedAt,
        ...(set ? { set: { weight: set.weight, reps: set.reps, durationSeconds: set.durationSeconds } } : {}),
      };
    }
  };

  for (const session of ordered) {
    let sessionVolume = 0;
    let sessionReps = 0;
    for (const s of session.sets) {
      if (!counts(s)) continue;
      const weight = s.weight ?? 0;
      const reps = s.reps ?? 0;
      sessionVolume += weight * reps;
      sessionReps += reps;
      consider('maxWeight', weight, session, s);
      consider('estimated1RM', estimate1RM(weight, reps), session, s);
      consider('bestSetVolume', weight * reps, session, s);
      consider('maxReps', reps, session, s);
      consider('maxDuration', s.durationSeconds ?? 0, session, s);
      if (weight > 0) {
        for (let r = 1; r <= Math.min(reps, MAX_REPS_FOR_1RM); r++) {
          const best = repBest.get(r);
          if (!best || weight > best.weight) {
            repBest.set(r, { reps: r, weight, workoutId: session.workoutId, startedAt: session.startedAt });
          }
        }
      }
    }
    consider('maxSessionVolume', sessionVolume, session);
    consider('maxSessionReps', sessionReps, session);
  }

  rec.repRecords = [...repBest.values()].sort((a, b) => a.reps - b.reps);
  return rec;
}

/**
 * Récords que bate la sesión `workoutId`, comparando el historial hasta ella
 * (incluida) con el mismo historial sin ella. La primera vez que se hace un
 * ejercicio no cuenta como récord: todo sería récord.
 */
export function newRecordsIn(
  sessionsUpToWorkout: readonly SessionInput[],
  workoutId: string,
  kinds: readonly RecordKind[],
): { kind: RecordKind; record: RecordValue }[] {
  const before = sessionsUpToWorkout.filter((s) => s.workoutId !== workoutId);
  if (before.length === 0) return [];
  const prev = computeRecords(before);
  const next = computeRecords(sessionsUpToWorkout);
  const result: { kind: RecordKind; record: RecordValue }[] = [];
  for (const kind of kinds) {
    const record = next[kind];
    if (record && record.workoutId === workoutId && (!prev[kind] || record.value > prev[kind]!.value)) {
      result.push({ kind, record });
    }
  }
  return result;
}

/** Valor del récord listo para mostrar: "120 kg", "15 reps", "1:30". */
export function formatRecordValue(kind: RecordKind, value: number, unit: WeightUnit, locale?: string): string {
  switch (kind) {
    case 'maxReps':
    case 'maxSessionReps':
      return `${value} reps`;
    case 'maxDuration':
      return formatDuration(value);
    case 'estimated1RM':
      // Una estimación no merece 2 decimales.
      return formatWeight(Math.round(value * 10) / 10, unit, locale);
    default:
      return formatWeight(value, unit, locale);
  }
}
