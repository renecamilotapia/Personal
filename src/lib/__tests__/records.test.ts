import { computeRecords, estimate1RM, newRecordsIn, relevantRecordKinds, type SessionInput } from '../records';

type S = { w?: number | null; r?: number | null; d?: number | null; type?: 'normal' | 'warmup' | 'drop' | 'failure'; done?: boolean };
const sets = (...xs: S[]) =>
  xs.map((x) => ({
    weight: x.w ?? null,
    reps: x.r ?? null,
    durationSeconds: x.d ?? null,
    setType: x.type ?? 'normal',
    completed: x.done ?? true,
  }));
const session = (workoutId: string, startedAt: number, ...xs: S[]): SessionInput => ({
  workoutId,
  startedAt,
  sets: sets(...xs),
});

describe('estimate1RM (Epley)', () => {
  it('1 rep = el propio peso; 5 reps a 100 → 116.7', () => {
    expect(estimate1RM(100, 1)).toBe(100);
    expect(estimate1RM(100, 5)).toBeCloseTo(116.667, 2);
  });
  it('no estima con más de 12 reps, sin peso o sin reps', () => {
    expect(estimate1RM(100, 13)).toBe(0);
    expect(estimate1RM(0, 5)).toBe(0);
    expect(estimate1RM(100, 0)).toBe(0);
  });
});

describe('computeRecords', () => {
  const history = [
    session('A', 1, { w: 60, r: 10, type: 'warmup' }, { w: 100, r: 5 }, { w: 100, r: 5 }),
    session('B', 2, { w: 140, r: 1, type: 'warmup' }, { w: 110, r: 3 }, { w: 80, r: 12 }),
    session('C', 3, { w: 110, r: 4 }, { w: 200, r: 1, done: false }),
  ];
  const rec = computeRecords(history);

  it('ignora calentamientos y series sin completar', () => {
    expect(rec.maxWeight).toMatchObject({ value: 110 });
  });

  it('a igual peso máximo gana la serie con más reps', () => {
    expect(rec.maxWeight).toMatchObject({ value: 110, workoutId: 'C', set: { weight: 110, reps: 4 } });
  });

  it('1RM estimado, mejor serie y volumen de sesión', () => {
    expect(rec.estimated1RM?.workoutId).toBe('C'); // 110×4 → 124.7 > 110×3 → 121
    expect(rec.estimated1RM?.value).toBeCloseTo(124.667, 2);
    expect(rec.bestSetVolume).toMatchObject({ value: 960, workoutId: 'B' }); // 80×12
    expect(rec.maxSessionVolume).toMatchObject({ value: 1290, workoutId: 'B' }); // 330 + 960
  });

  it('récords por reps: mayor peso con al menos N reps', () => {
    const byReps = Object.fromEntries(rec.repRecords.map((r) => [r.reps, r.weight]));
    expect(byReps[1]).toBe(110);
    expect(byReps[4]).toBe(110);
    expect(byReps[5]).toBe(100);
    expect(byReps[6]).toBe(80);
    expect(byReps[12]).toBe(80);
    expect(byReps[13]).toBeUndefined();
  });

  it('un empate no cambia de dueño: se queda el primero', () => {
    const r = computeRecords([session('A', 1, { w: 100, r: 5 }), session('B', 2, { w: 100, r: 5 })]);
    expect(r.estimated1RM?.workoutId).toBe('A');
    expect(r.bestSetVolume?.workoutId).toBe('A');
  });

  it('ejercicios de reps y de tiempo', () => {
    const r = computeRecords([session('A', 1, { r: 10 }, { r: 8 }), session('B', 2, { r: 12 }, { d: 90 })]);
    expect(r.maxReps).toMatchObject({ value: 12, workoutId: 'B' });
    expect(r.maxSessionReps).toMatchObject({ value: 18, workoutId: 'A' });
    expect(r.maxDuration).toMatchObject({ value: 90, workoutId: 'B' });
    expect(r.maxWeight).toBeUndefined();
  });

  it('sin historial: sin récords', () => {
    expect(computeRecords([])).toEqual({ repRecords: [] });
  });
});

describe('newRecordsIn', () => {
  const kinds = relevantRecordKinds('weight_reps');

  it('la primera sesión de un ejercicio no cuenta como récord', () => {
    expect(newRecordsIn([session('A', 1, { w: 100, r: 5 })], 'A', kinds)).toEqual([]);
  });

  it('detecta solo lo que mejora estrictamente', () => {
    const hist = [session('A', 1, { w: 100, r: 5 }), session('B', 2, { w: 100, r: 6 })];
    expect(newRecordsIn(hist, 'B', kinds).map((r) => r.kind)).toEqual([
      'estimated1RM',
      // maxWeight no: mismo peso (más reps no es "más peso")
      'bestSetVolume',
      'maxSessionVolume',
    ]);
    const tie = [session('A', 1, { w: 100, r: 5 }), session('B', 2, { w: 100, r: 5 })];
    expect(newRecordsIn(tie, 'B', kinds)).toEqual([]);
  });

  it('solo los tipos relevantes para el ejercicio', () => {
    expect(relevantRecordKinds('reps')).toEqual(['maxReps', 'maxSessionReps']);
    expect(relevantRecordKinds('time')).toEqual(['maxDuration']);
  });
});
