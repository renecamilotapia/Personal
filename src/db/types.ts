import type { BaseSQLiteDatabase } from 'drizzle-orm/sqlite-core';

import type * as schema from './schema';

/**
 * Tipo de la base de datos usado por los repositorios. Es el tipo común entre el
 * driver de expo-sqlite (app) y el de better-sqlite3 (tests), así que los
 * repositorios se pueden probar en Node sin un dispositivo.
 */
export type AppDb = BaseSQLiteDatabase<'sync', any, typeof schema>;
