import { addDatabaseChangeListener } from 'expo-sqlite';
import { useEffect, useMemo, useState } from 'react';

/**
 * Ejecuta `read` (síncrono) y lo vuelve a ejecutar cuando cambia alguna de las
 * tablas indicadas. A diferencia de useLiveQuery de Drizzle, sirve para
 * lecturas que combinan varias tablas (p. ej. sesión + ejercicios + series).
 *
 * `key` identifica lo que se lee (p. ej. el id de la sesión): si cambia, se
 * vuelve a leer.
 */
export function useLiveData<T>(read: () => T, tables: readonly string[], key = ''): T {
  const [version, setVersion] = useState(0);
  const tablesKey = tables.join(',');

  useEffect(() => {
    const watched = new Set(tablesKey.split(','));
    const sub = addDatabaseChangeListener((event) => {
      if (watched.has(event.tableName)) setVersion((v) => v + 1);
    });
    return () => sub.remove();
  }, [tablesKey]);

  // `read` es una función nueva en cada render; lo que importa es key + version.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => read(), [version, key]);
}
