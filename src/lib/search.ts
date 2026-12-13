import type { Equipment, Exercise, MuscleGroup } from '@/db/schema';

/** Minúsculas y sin tildes: "Prénsa" → "prensa". */
export function normalizeForSearch(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();
}

export interface ExerciseFilter {
  query: string;
  muscleGroups: readonly MuscleGroup[];
  equipment: readonly Equipment[];
}

/**
 * Filtra por nombre visible (ya traducido) y por categorías. Todas las palabras
 * de la búsqueda deben aparecer, en cualquier orden: "press banca" encuentra
 * "Press de banca (barra)".
 */
export function filterExercises<T extends Pick<Exercise, 'muscleGroup' | 'equipment'>>(
  items: readonly T[],
  filter: ExerciseFilter,
  displayName: (item: T) => string,
): T[] {
  const words = normalizeForSearch(filter.query).split(/\s+/).filter(Boolean);
  return items.filter((item) => {
    if (filter.muscleGroups.length && !filter.muscleGroups.includes(item.muscleGroup)) return false;
    if (filter.equipment.length && !filter.equipment.includes(item.equipment)) return false;
    if (!words.length) return true;
    const name = normalizeForSearch(displayName(item));
    return words.every((w) => name.includes(w));
  });
}

/** Orden alfabético según el idioma, ignorando tildes. */
export function sortByDisplayName<T>(items: readonly T[], displayName: (item: T) => string, locale: string): T[] {
  const collator = new Intl.Collator(locale, { sensitivity: 'base' });
  return [...items].sort((a, b) => collator.compare(displayName(a), displayName(b)));
}
