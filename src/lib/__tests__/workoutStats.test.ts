import { formatDuration, parseDurationInput } from '../duration';
import { RPE_VALUES, setLabels, summarizeWorkout, timeOfDay } from '../workoutStats';

describe('summarizeWorkout', () => {
  it('suma volumen de series completadas sin contar calentamientos', () => {
    const s = summarizeWorkout({ startedAt: 0, finishedAt: 3_725_000 }, [
      {
        sets: [
          { weight: 60, reps: 10, completed: true, setType: 'warmup' },
          { weight: 100, reps: 5, completed: true, setType: 'normal' },
          { weight: 100, reps: 5, completed: false, setType: 'normal' },
        ],
      },
      { sets: [{ weight: null, reps: 12, completed: true, setType: 'failure' }] },
      { sets: [{ weight: 20, reps: 10, completed: false, setType: 'normal' }] },
    ]);
    expect(s).toEqual({ durationSeconds: 3725, volumeKg: 500, completedSets: 3, exerciseCount: 2 });
  });

  it('usa "ahora" si la sesión sigue en curso', () => {
    expect(summarizeWorkout({ startedAt: 1000, finishedAt: null }, [], 61_000).durationSeconds).toBe(60);
  });
});

describe('etiquetas y tipos de serie', () => {
  it('numera sin contar calentamientos', () => {
    expect(
      setLabels([
        { setType: 'warmup' },
        { setType: 'warmup' },
        { setType: 'normal' },
        { setType: 'normal' },
        { setType: 'failure' },
        { setType: 'drop' },
      ]),
    ).toEqual(['W', 'W', '1', '2', 'F', 'D']);
  });

  it('RPE de 6 a 10 en pasos de 0.5', () => {
    expect(RPE_VALUES).toEqual([6, 6.5, 7, 7.5, 8, 8.5, 9, 9.5, 10]);
  });

  it('franja del día', () => {
    expect(timeOfDay(new Date(2026, 0, 1, 7))).toBe('morning');
    expect(timeOfDay(new Date(2026, 0, 1, 15))).toBe('afternoon');
    expect(timeOfDay(new Date(2026, 0, 1, 22))).toBe('evening');
    expect(timeOfDay(new Date(2026, 0, 1, 2))).toBe('evening');
  });
});

describe('duración', () => {
  it.each([
    ['90', 90],
    ['1:30', 90],
    ['0:45', 45],
    ['1:02:03', 3723],
  ])('parseDurationInput(%p) → %p', (input, expected) => {
    expect(parseDurationInput(input)).toBe(expected);
  });

  it.each(['', 'abc', '1:75', '1:2:3:4', '-5'])('parseDurationInput(%p) → null', (input) => {
    expect(parseDurationInput(input)).toBeNull();
  });

  it('formatea', () => {
    expect(formatDuration(45)).toBe('0:45');
    expect(formatDuration(90)).toBe('1:30');
    expect(formatDuration(3723)).toBe('1:02:03');
  });
});
