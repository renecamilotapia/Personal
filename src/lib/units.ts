export type WeightUnit = 'kg' | 'lb';

export const KG_PER_LB = 0.45359237;

export function kgToLb(kg: number): number {
  return kg / KG_PER_LB;
}

export function lbToKg(lb: number): number {
  return lb * KG_PER_LB;
}

/** Convierte un peso guardado (kg) a la unidad de visualización. */
export function fromKg(kg: number, unit: WeightUnit): number {
  return unit === 'kg' ? kg : kgToLb(kg);
}

/** Convierte lo que escribe el usuario (en su unidad) a kg para guardar. */
export function toKg(value: number, unit: WeightUnit): number {
  return unit === 'kg' ? value : lbToKg(value);
}

/**
 * Redondea para mostrar: máximo 2 decimales y sin ceros sobrantes.
 * 100 lb → 45.36 kg; 45.359237 kg mostrados en lb → 100.
 */
export function roundForDisplay(value: number): number {
  return Math.round(value * 100) / 100;
}

export function formatWeight(kg: number, unit: WeightUnit, locale?: string): string {
  const value = roundForDisplay(fromKg(kg, unit));
  return `${value.toLocaleString(locale, { maximumFractionDigits: 2 })} ${unit}`;
}

/**
 * Interpreta lo que escribe el usuario. Acepta coma o punto decimal.
 * Devuelve null si está vacío o no es un número válido y no negativo.
 */
export function parseWeightInput(text: string): number | null {
  const normalized = text.trim().replace(',', '.');
  if (!normalized || !/^\d*\.?\d+$|^\d+\.$/.test(normalized)) return null;
  const n = Number(normalized);
  return Number.isFinite(n) && n >= 0 ? n : null;
}
