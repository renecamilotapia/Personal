import { BUILTIN_EXERCISES } from '@/db/seed/exercises';
import { EQUIPMENT, LOG_TYPES, MUSCLE_GROUPS, SET_TYPES } from '@/db/schema';

import { en } from '../locales/en';
import { es } from '../locales/es';

function keyPaths(obj: object, prefix = ''): string[] {
  return Object.entries(obj).flatMap(([k, v]) =>
    typeof v === 'object' && v ? keyPaths(v, `${prefix}${k}.`) : [`${prefix}${k}`],
  );
}

describe('traducciones', () => {
  it('es y en tienen exactamente las mismas claves', () => {
    expect(keyPaths(en).sort()).toEqual(keyPaths(es).sort());
  });

  it('cada ejercicio incluido tiene nombre en español y no sobra ninguno', () => {
    expect(Object.keys(es.exerciseNames).sort()).toEqual(BUILTIN_EXERCISES.map((e) => e.key).sort());
  });

  it('todas las categorías del esquema están traducidas', () => {
    for (const locale of [es, en]) {
      expect(Object.keys(locale.muscleGroups).sort()).toEqual([...MUSCLE_GROUPS].sort());
      expect(Object.keys(locale.equipment).sort()).toEqual([...EQUIPMENT].sort());
      expect(Object.keys(locale.logTypes).sort()).toEqual([...LOG_TYPES].sort());
      expect(Object.keys(locale.setTypes).sort()).toEqual([...SET_TYPES].sort());
    }
  });

  it('no hay textos vacíos', () => {
    for (const locale of [es, en]) {
      const empty = keyPaths(locale).filter((p) => {
        const v = p.split('.').reduce<unknown>((o, k) => (o as Record<string, unknown>)[k], locale);
        return typeof v !== 'string' || !v.trim();
      });
      expect(empty).toEqual([]);
    }
  });
});
