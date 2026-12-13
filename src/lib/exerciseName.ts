import type { TFunction } from 'i18next';
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';

import type { Exercise } from '@/db/schema';

type Nameable = Pick<Exercise, 'name' | 'builtinKey'>;

/** Nombre visible: traducido para los incluidos, tal cual para los propios. */
export function exerciseDisplayName(t: TFunction, ex: Nameable): string {
  if (!ex.builtinKey) return ex.name;
  // La clave es dinámica, así que salimos del tipado estricto de claves.
  return (t as unknown as (k: string, o: object) => string)(`exerciseNames.${ex.builtinKey}`, {
    defaultValue: ex.name,
  });
}

export function useExerciseName() {
  const { t, i18n } = useTranslation();
  // i18n.language en deps: recalcula al cambiar de idioma.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useCallback((ex: Nameable) => exerciseDisplayName(t, ex), [t, i18n.language]);
}
