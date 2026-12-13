/**
 * Lógica pura del temporizador de descanso. El estado es la HORA DE FIN, no un
 * contador: así sigue siendo correcto si la app pasa a segundo plano o se cierra.
 */
export interface RestTimerState {
  /** epoch ms en que termina el descanso */
  endAt: number;
  /** duración total (s), para la barra de progreso */
  durationSeconds: number;
}

export const REST_PRESETS: readonly number[] = [0, 30, 45, 60, 90, 120, 150, 180, 240, 300];
export const DEFAULT_REST_SECONDS = 120;
export const REST_ADJUST_STEP = 15;

export function startTimer(seconds: number, now: number): RestTimerState | null {
  if (!(seconds > 0)) return null;
  return { endAt: now + seconds * 1000, durationSeconds: seconds };
}

export function remainingSeconds(state: RestTimerState, now: number): number {
  return Math.max(0, Math.ceil((state.endAt - now) / 1000));
}

/** 1 = recién empezado, 0 = terminado. */
export function progress(state: RestTimerState, now: number): number {
  if (state.durationSeconds <= 0) return 0;
  return Math.min(1, Math.max(0, (state.endAt - now) / (state.durationSeconds * 1000)));
}

/** ±segundos. Si el ajuste lo deja sin tiempo, el descanso termina (null). */
export function adjustTimer(state: RestTimerState, deltaSeconds: number, now: number): RestTimerState | null {
  const endAt = state.endAt + deltaSeconds * 1000;
  if (endAt <= now) return null;
  return { endAt, durationSeconds: Math.max(1, state.durationSeconds + deltaSeconds) };
}

/** Descanso del ejercicio si tiene uno propio (0 = sin descanso); si no, el por defecto. */
export function resolveRestSeconds(exerciseRest: number | null | undefined, defaultRest: number): number {
  return exerciseRest ?? defaultRest;
}

export function serializeTimer(state: RestTimerState | null): string {
  return state ? JSON.stringify(state) : '';
}

/** Recupera el temporizador guardado; null si no hay, está corrupto o ya expiró. */
export function parseStoredTimer(raw: string | null, now: number): RestTimerState | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as Partial<RestTimerState>;
    if (typeof v.endAt !== 'number' || typeof v.durationSeconds !== 'number') return null;
    return v.endAt > now ? { endAt: v.endAt, durationSeconds: v.durationSeconds } : null;
  } catch {
    return null;
  }
}
