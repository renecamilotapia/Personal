import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { db } from '@/db/client';
import { listExercisesQuery } from '@/db/repositories/exercises';
import type { Equipment, MuscleGroup } from '@/db/schema';
import { useExerciseName } from '@/lib/exerciseName';
import { filterExercises, sortByDisplayName } from '@/lib/search';

export interface LibraryFilter {
  query: string;
  muscleGroups: MuscleGroup[];
  equipment: Equipment[];
  /** true = solo archivados; false = solo activos. */
  archived: boolean;
}

/** Lista de ejercicios en vivo, filtrada y ordenada por nombre visible. */
export function useExerciseLibrary(filter: LibraryFilter) {
  const { i18n } = useTranslation();
  const displayName = useExerciseName();
  const { data } = useLiveQuery(listExercisesQuery(db, { includeArchived: true }));
  const { query, muscleGroups, equipment, archived } = filter;

  const exercises = useMemo(() => {
    const pool = data.filter((e) => (archived ? e.archivedAt != null : e.archivedAt == null));
    const filtered = filterExercises(pool, { query, muscleGroups, equipment }, displayName);
    return sortByDisplayName(filtered, displayName, i18n.language);
  }, [data, archived, query, muscleGroups, equipment, displayName, i18n.language]);

  return { exercises, displayName };
}

export function toggleInList<T>(list: readonly T[], value: T): T[] {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
}
