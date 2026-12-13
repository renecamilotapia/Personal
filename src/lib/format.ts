import type { LogType, WorkoutSet } from '@/db/schema';

import { formatDuration } from './duration';
import { formatWeight, fromKg, roundForDisplay, type WeightUnit } from './units';

type SummarySet = Pick<WorkoutSet, 'weight' | 'reps' | 'durationSeconds' | 'rpe'>;

/**
 * Resumen de una serie en una línea:
 *   "100 kg × 5 @ 8" · "12 reps" · "1:30" · "20 kg × 1:00"
 */
export function formatSetSummary(set: SummarySet, logType: LogType, unit: WeightUnit, locale?: string): string {
  const weight = set.weight != null && set.weight > 0 ? formatWeight(set.weight, unit, locale) : null;
  let main: string;
  switch (logType) {
    case 'weight_reps':
      main = weight ? `${weight} × ${set.reps ?? 0}` : `${set.reps ?? 0} reps`;
      break;
    case 'reps':
      main = `${set.reps ?? 0} reps`;
      break;
    case 'time':
      main = formatDuration(set.durationSeconds ?? 0);
      break;
    case 'weight_time':
      main = weight ? `${weight} × ${formatDuration(set.durationSeconds ?? 0)}` : formatDuration(set.durationSeconds ?? 0);
      break;
  }
  return set.rpe != null ? `${main} @ ${set.rpe}` : main;
}

/**
 * Versión corta para la columna "Anterior" (sin unidad, cabe en ~60 px):
 *   "100×5" · "12" · "1:30" · "20×1:00"
 */
export function formatSetCompact(
  set: Pick<WorkoutSet, 'weight' | 'reps' | 'durationSeconds'>,
  logType: LogType,
  unit: WeightUnit,
): string {
  const w = set.weight != null && set.weight > 0 ? String(roundForDisplay(fromKg(set.weight, unit))) : null;
  const d = formatDuration(set.durationSeconds ?? 0);
  switch (logType) {
    case 'weight_reps':
      return w ? `${w}×${set.reps ?? 0}` : String(set.reps ?? 0);
    case 'reps':
      return String(set.reps ?? 0);
    case 'time':
      return d;
    case 'weight_time':
      return w ? `${w}×${d}` : d;
  }
}

function capitalize(s: string): string {
  return s.charAt(0).toLocaleUpperCase() + s.slice(1);
}

/** "Lunes, 7 de diciembre" (+ año si no es el actual). */
export function formatWorkoutDate(ts: number, locale: string, now: number = Date.now()): string {
  const d = new Date(ts);
  const sameYear = d.getFullYear() === new Date(now).getFullYear();
  return capitalize(
    d.toLocaleDateString(locale, {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      ...(sameYear ? {} : { year: 'numeric' }),
    }),
  );
}

export function formatTime(ts: number, locale: string): string {
  return new Date(ts).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' });
}

/** "Diciembre de 2026" */
export function formatMonth(ts: number, locale: string): string {
  return capitalize(new Date(ts).toLocaleDateString(locale, { month: 'long', year: 'numeric' }));
}

export interface MonthSection<T> {
  key: string;
  /** Marca de tiempo de cualquier día del mes (para formatear el título). */
  ts: number;
  data: T[];
}

/** Agrupa una lista ya ordenada por fecha en secciones por mes (hora local). */
export function groupByMonth<T>(items: readonly T[], getTs: (item: T) => number): MonthSection<T>[] {
  const sections: MonthSection<T>[] = [];
  for (const item of items) {
    const ts = getTs(item);
    const d = new Date(ts);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const last = sections[sections.length - 1];
    if (last?.key === key) last.data.push(item);
    else sections.push({ key, ts, data: [item] });
  }
  return sections;
}
