import { moveItem } from '@/lib/reorder';
import { exportFileName } from '@/lib/shareExport';

jest.mock('expo-file-system', () => ({}));
jest.mock('expo-sharing', () => ({}));

describe('moveItem', () => {
  it('mueve hacia abajo y hacia arriba sin tocar el original', () => {
    const list = ['a', 'b', 'c', 'd'];
    expect(moveItem(list, 0, 2)).toEqual(['b', 'c', 'a', 'd']);
    expect(moveItem(list, 3, 1)).toEqual(['a', 'd', 'b', 'c']);
    expect(moveItem(list, 1, 1)).toEqual(list);
    expect(list).toEqual(['a', 'b', 'c', 'd']);
  });
});

describe('exportFileName', () => {
  it('usa la fecha local', () => {
    expect(exportFileName('json', new Date(2026, 0, 5, 23, 30))).toBe('forja-2026-01-05.json');
    expect(exportFileName('csv', new Date(2026, 11, 13))).toBe('forja-2026-12-13.csv');
  });
});
