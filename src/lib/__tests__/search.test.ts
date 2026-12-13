import type { Equipment, MuscleGroup } from '@/db/schema';

import { filterExercises, normalizeForSearch, sortByDisplayName } from '../search';

type Item = { name: string; muscleGroup: MuscleGroup; equipment: Equipment };
const items: Item[] = [
  { name: 'Press de banca (barra)', muscleGroup: 'chest', equipment: 'barbell' },
  { name: 'Press militar (barra)', muscleGroup: 'shoulders', equipment: 'barbell' },
  { name: 'Curl de bíceps (mancuernas)', muscleGroup: 'biceps', equipment: 'dumbbell' },
  { name: 'Extensión de cuádriceps (máquina)', muscleGroup: 'quads', equipment: 'machine' },
];
const name = (i: Item) => i.name;
const none = { muscleGroups: [], equipment: [] };

describe('search', () => {
  it('normaliza tildes y mayúsculas', () => {
    expect(normalizeForSearch('  Cuádriceps MÁQUINA ')).toBe('cuadriceps maquina');
  });

  it('busca sin tildes y con palabras en cualquier orden', () => {
    expect(filterExercises(items, { query: 'biceps', ...none }, name)).toHaveLength(1);
    expect(filterExercises(items, { query: 'barra press', ...none }, name)).toHaveLength(2);
    expect(filterExercises(items, { query: 'banca barra', ...none }, name).map(name)).toEqual([
      'Press de banca (barra)',
    ]);
  });

  it('combina filtros de músculo y equipo (O dentro de cada grupo, Y entre grupos)', () => {
    const r = filterExercises(
      items,
      { query: '', muscleGroups: ['chest', 'quads'], equipment: ['barbell'] },
      name,
    );
    expect(r.map(name)).toEqual(['Press de banca (barra)']);
  });

  it('ordena ignorando tildes', () => {
    const sorted = sortByDisplayName(['Zancadas', 'Elevación', 'Ápice', 'Banca'], (s) => s, 'es');
    expect(sorted).toEqual(['Ápice', 'Banca', 'Elevación', 'Zancadas']);
  });
});
