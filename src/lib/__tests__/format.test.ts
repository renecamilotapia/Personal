import { formatSetSummary, groupByMonth } from '../format';
import { lbToKg } from '../units';

describe('formatSetSummary', () => {
  const base = { weight: null, reps: null, durationSeconds: null, rpe: null };

  it('peso y reps, con RPE', () => {
    expect(formatSetSummary({ ...base, weight: 100, reps: 5, rpe: 8 }, 'weight_reps', 'kg', 'en')).toBe('100 kg × 5 @ 8');
    expect(formatSetSummary({ ...base, weight: lbToKg(225), reps: 3 }, 'weight_reps', 'lb', 'en')).toBe('225 lb × 3');
  });

  it('sin peso muestra solo reps', () => {
    expect(formatSetSummary({ ...base, weight: 0, reps: 12 }, 'weight_reps', 'kg', 'en')).toBe('12 reps');
    expect(formatSetSummary({ ...base, reps: 12 }, 'reps', 'kg', 'en')).toBe('12 reps');
  });

  it('tiempo y peso + tiempo', () => {
    expect(formatSetSummary({ ...base, durationSeconds: 90 }, 'time', 'kg', 'en')).toBe('1:30');
    expect(formatSetSummary({ ...base, weight: 20, durationSeconds: 60 }, 'weight_time', 'kg', 'en')).toBe('20 kg × 1:00');
  });
});

describe('groupByMonth', () => {
  it('agrupa por mes manteniendo el orden', () => {
    const items = [
      new Date(2026, 11, 20).getTime(),
      new Date(2026, 11, 2).getTime(),
      new Date(2026, 10, 30).getTime(),
      new Date(2025, 10, 30).getTime(),
    ];
    const sections = groupByMonth(items, (x) => x);
    expect(sections.map((s) => [s.key, s.data.length])).toEqual([
      ['2026-12', 2],
      ['2026-11', 1],
      ['2025-11', 1],
    ]);
  });
});
