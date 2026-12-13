import {
  adjustTimer,
  parseStoredTimer,
  progress,
  remainingSeconds,
  resolveRestSeconds,
  serializeTimer,
  startTimer,
} from '../restTimer';

describe('restTimer', () => {
  it('arranca con hora de fin; 0 o negativo no arranca', () => {
    expect(startTimer(90, 1000)).toEqual({ endAt: 91_000, durationSeconds: 90 });
    expect(startTimer(0, 1000)).toBeNull();
    expect(startTimer(-5, 1000)).toBeNull();
  });

  it('el tiempo restante se calcula con el reloj (no depende de ticks)', () => {
    const t = startTimer(90, 0)!;
    expect(remainingSeconds(t, 0)).toBe(90);
    expect(remainingSeconds(t, 500)).toBe(90); // redondea hacia arriba: no muestra 89 antes de tiempo
    expect(remainingSeconds(t, 60_000)).toBe(30);
    expect(remainingSeconds(t, 200_000)).toBe(0);
  });

  it('progreso de 1 a 0', () => {
    const t = startTimer(100, 0)!;
    expect(progress(t, 0)).toBe(1);
    expect(progress(t, 25_000)).toBeCloseTo(0.75);
    expect(progress(t, 500_000)).toBe(0);
  });

  it('±15 s mueve la hora de fin y la duración; si se queda sin tiempo, termina', () => {
    const t = startTimer(60, 0)!;
    expect(adjustTimer(t, 15, 10_000)).toEqual({ endAt: 75_000, durationSeconds: 75 });
    expect(adjustTimer(t, -15, 10_000)).toEqual({ endAt: 45_000, durationSeconds: 45 });
    expect(adjustTimer(t, -15, 50_000)).toBeNull();
  });

  it('descanso del ejercicio o el por defecto (0 = sin descanso)', () => {
    expect(resolveRestSeconds(null, 120)).toBe(120);
    expect(resolveRestSeconds(undefined, 120)).toBe(120);
    expect(resolveRestSeconds(180, 120)).toBe(180);
    expect(resolveRestSeconds(0, 120)).toBe(0);
  });

  it('persistencia: recupera si no ha expirado', () => {
    const t = startTimer(60, 0)!;
    const raw = serializeTimer(t);
    expect(parseStoredTimer(raw, 30_000)).toEqual(t);
    expect(parseStoredTimer(raw, 60_000)).toBeNull();
    expect(parseStoredTimer('', 0)).toBeNull();
    expect(parseStoredTimer(null, 0)).toBeNull();
    expect(parseStoredTimer('{roto', 0)).toBeNull();
    expect(parseStoredTimer('{"endAt":"x"}', 0)).toBeNull();
  });
});
