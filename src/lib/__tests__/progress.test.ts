import { buildSeries, compareSessions, filterRange, metricsFor, niceTicks } from '../progress';

const set = (w: number | null, r: number | null, extra: Partial<{ type: 'warmup' | 'normal'; done: boolean; d: number }> = {}) => ({
  weight: w,
  reps: r,
  durationSeconds: extra.d ?? null,
  setType: extra.type ?? ('normal' as const),
  completed: extra.done ?? true,
});

const sessions = [
  { workoutId: 'B', startedAt: 2000, sets: [set(110, 3), set(100, 5)] },
  { workoutId: 'A', startedAt: 1000, sets: [set(60, 10, { type: 'warmup' }), set(100, 5)] },
  { workoutId: 'C', startedAt: 3000, sets: [set(60, 10, { type: 'warmup' }), set(200, 1, { done: false })] },
];

describe('buildSeries', () => {
  it('un punto por sesión, ordenado, sin calentamientos ni series sin completar', () => {
    expect(buildSeries(sessions, 'maxWeight').map((p) => [p.workoutId, p.value])).toEqual([
      ['A', 100],
      ['B', 110],
    ]); // C solo tiene calentamiento + una serie sin completar → sin punto
  });

  it('volumen y 1RM estimado por sesión', () => {
    expect(buildSeries(sessions, 'sessionVolume').map((p) => p.value)).toEqual([500, 830]);
    const e1rm = buildSeries(sessions, 'estimated1RM').map((p) => Math.round(p.value * 10) / 10);
    expect(e1rm).toEqual([116.7, 121]);
  });

  it('métricas por tipo de ejercicio', () => {
    expect(metricsFor('weight_reps')).toEqual(['estimated1RM', 'maxWeight', 'sessionVolume']);
    expect(metricsFor('time')).toEqual(['maxDuration']);
  });
});

describe('filterRange', () => {
  const DAY = 86_400_000;
  const now = 400 * DAY;
  const pts = [10, 300, 380, 395].map((d) => ({ ts: d * DAY, value: d, workoutId: String(d) }));
  it('recorta por rango', () => {
    expect(filterRange(pts, '1m', now).map((p) => p.value)).toEqual([380, 395]);
    expect(filterRange(pts, '3m', now).map((p) => p.value)).toEqual([380, 395]); // día 300: 100 días antes, fuera de 3 meses
    expect(filterRange(pts, '1y', now).map((p) => p.value)).toEqual([300, 380, 395]);
    expect(filterRange(pts, 'all', now)).toHaveLength(4);
  });
});

describe('niceTicks', () => {
  it('números redondos que cubren el rango', () => {
    expect(niceTicks(97, 123)).toEqual([90, 100, 110, 120, 130]);
    expect(niceTicks(0, 1000)).toEqual([0, 500, 1000]);
    expect(niceTicks(1.2, 3.9)).toEqual([1, 2, 3, 4]);
  });
  it('un solo valor: abre un margen alrededor', () => {
    const t = niceTicks(100, 100);
    expect(t[0]!).toBeLessThan(100);
    expect(t[t.length - 1]!).toBeGreaterThan(100);
  });
  it('nunca negativos', () => {
    expect(niceTicks(0.5, 0.5).every((v) => v >= 0)).toBe(true);
  });
});

describe('compareSessions', () => {
  it('peso y reps: compara el 1RM estimado', () => {
    const cmp = compareSessions('weight_reps', [set(100, 6)], [set(100, 5)]);
    expect(cmp?.metric).toBe('estimated1RM');
    expect(cmp!.current).toBeGreaterThan(cmp!.previous);
  });

  it('sin lastre (peso vacío) cae a reps', () => {
    expect(compareSessions('weight_reps', [set(null, 12)], [set(null, 10)])).toEqual({
      metric: 'maxReps',
      current: 12,
      previous: 10,
    });
  });

  it('por tiempo y sin nada comparable', () => {
    expect(compareSessions('time', [set(null, null, { d: 90 })], [set(null, null, { d: 60 })])?.metric).toBe(
      'maxDuration',
    );
    // Solo calentamientos la vez anterior: no hay con qué comparar.
    expect(compareSessions('weight_reps', [set(100, 5)], [set(60, 10, { type: 'warmup' })])).toBeNull();
  });
});
