import type { LogType } from '@/db/schema';

import { estimate1RM, type RecordSet } from './records';

/** Métricas del gráfico de progreso: un punto por sesión. */
export const PROGRESS_METRICS = [
  'estimated1RM',
  'maxWeight',
  'sessionVolume',
  'maxReps',
  'sessionReps',
  'maxDuration',
] as const;
export type ProgressMetric = (typeof PROGRESS_METRICS)[number];

export const PROGRESS_RANGES = ['1m', '3m', '1y', 'all'] as const;
export type ProgressRange = (typeof PROGRESS_RANGES)[number];

export interface ProgressPoint {
  ts: number;
  value: number;
  workoutId: string;
}

export function metricsFor(logType: LogType): ProgressMetric[] {
  switch (logType) {
    case 'weight_reps':
      return ['estimated1RM', 'maxWeight', 'sessionVolume'];
    case 'reps':
      return ['maxReps', 'sessionReps'];
    case 'time':
      return ['maxDuration'];
    case 'weight_time':
      return ['maxWeight', 'maxDuration'];
  }
}

/** ¿La métrica es un peso (se convierte a kg/lb al mostrar)? */
export function isWeightMetric(m: ProgressMetric): boolean {
  return m === 'estimated1RM' || m === 'maxWeight' || m === 'sessionVolume';
}

/** Valor de la métrica en una sesión (sin calentamientos ni series sin completar). */
export function sessionMetricValue(sets: readonly RecordSet[], metric: ProgressMetric): number {
  let value = 0;
  for (const s of sets) {
    if (!s.completed || s.setType === 'warmup') continue;
    const w = s.weight ?? 0;
    const r = s.reps ?? 0;
    switch (metric) {
      case 'estimated1RM':
        value = Math.max(value, estimate1RM(w, r));
        break;
      case 'maxWeight':
        value = Math.max(value, w);
        break;
      case 'sessionVolume':
        value += w * r;
        break;
      case 'maxReps':
        value = Math.max(value, r);
        break;
      case 'sessionReps':
        value += r;
        break;
      case 'maxDuration':
        value = Math.max(value, s.durationSeconds ?? 0);
        break;
    }
  }
  return value;
}

/**
 * Un punto por sesión, de la más antigua a la más reciente. Las sesiones sin
 * valor para la métrica (p. ej. solo calentamientos) no generan punto: un 0
 * fingiría una caída que no ha ocurrido.
 */
export function buildSeries(
  sessions: readonly { workoutId: string; startedAt: number; sets: readonly RecordSet[] }[],
  metric: ProgressMetric,
): ProgressPoint[] {
  return sessions
    .map((s) => ({ ts: s.startedAt, value: sessionMetricValue(s.sets, metric), workoutId: s.workoutId }))
    .filter((p) => p.value > 0)
    .sort((a, b) => a.ts - b.ts);
}

const DAY = 24 * 60 * 60 * 1000;
const RANGE_DAYS: Record<Exclude<ProgressRange, 'all'>, number> = { '1m': 31, '3m': 92, '1y': 366 };

export function filterRange(points: readonly ProgressPoint[], range: ProgressRange, now: number): ProgressPoint[] {
  if (range === 'all') return [...points];
  const from = now - RANGE_DAYS[range] * DAY;
  return points.filter((p) => p.ts >= from);
}

/**
 * Marcas del eje Y en números redondos (1, 2, 2.5 o 5 × 10^n) que cubren
 * [min, max]. El eje no empieza en 0: en fuerza importan las diferencias
 * pequeñas (100 → 105 kg), y un eje desde 0 las aplasta.
 */
export function niceTicks(min: number, max: number, target = 4): number[] {
  if (!Number.isFinite(min) || !Number.isFinite(max)) return [];
  if (min === max) {
    const pad = Math.max(1, Math.abs(min) * 0.05);
    min -= pad;
    max += pad;
  }
  const rawStep = (max - min) / Math.max(1, target - 1);
  const mag = 10 ** Math.floor(Math.log10(rawStep));
  const step = ([1, 2, 2.5, 5, 10].find((m) => m * mag >= rawStep) ?? 10) * mag;
  const start = Math.floor(min / step) * step;
  const end = Math.ceil(max / step) * step;
  const ticks: number[] = [];
  for (let v = start; v <= end + step / 2; v += step) ticks.push(Math.round(v * 1e6) / 1e6);
  return ticks.filter((v) => v >= 0);
}

// ---------- Comparación con la sesión anterior ----------

export interface MetricComparison {
  metric: ProgressMetric;
  current: number;
  previous: number;
}

/**
 * Compara un ejercicio con la vez anterior usando la primera métrica que
 * tenga valor en ambas sesiones: así un ejercicio con peso hecho sin lastre
 * (dominadas) se compara por reps en vez de no compararse.
 */
export function compareSessions(
  logType: LogType,
  current: readonly RecordSet[],
  previous: readonly RecordSet[],
): MetricComparison | null {
  const candidates: ProgressMetric[] =
    logType === 'weight_reps' ? [...metricsFor(logType), 'maxReps', 'sessionReps'] : metricsFor(logType);
  for (const metric of candidates) {
    const c = sessionMetricValue(current, metric);
    const p = sessionMetricValue(previous, metric);
    if (c > 0 && p > 0) return { metric, current: c, previous: p };
  }
  return null;
}
