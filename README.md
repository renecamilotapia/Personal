# Forja

App de registro de entrenamientos de fuerza. Expo (SDK 58) + TypeScript + SQLite local (expo-sqlite + Drizzle ORM). Todo funciona sin conexión.

## Arrancar (development build)

La app usa módulos nativos (SQLite, notificaciones, keep-awake, selector de fecha, SVG, archivos y compartir), así que se ejecuta con un **development build**, no con Expo Go.

```bash
npm install

# Opción A: compilar en local (Android Studio / Xcode instalados)
npx expo run:android      # o: npx expo run:ios

# Opción B: compilar en la nube con EAS e instalar el .apk/.ipa en el móvil
npx eas-cli@latest build --profile development --platform android
# …y luego, cada día:
npm start                 # expo start --dev-client
```

Solo hay que recompilar el development build al añadir o actualizar una librería con código nativo. Los cambios de JS/TS se recargan al momento.

## Scripts

| Comando | Qué hace |
|---|---|
| `npm start` | Servidor de desarrollo para el development build |
| `npm test` | Tests (Jest; los repositorios se prueban contra SQLite real en memoria) |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | ESLint (config de Expo) |
| `npm run db:generate` | Genera una migración tras cambiar `src/db/schema.ts` |

## Estructura

```
src/
  app/                 Pantallas (expo-router: cada archivo es una ruta)
    (tabs)/            Entrenar · Historial · Ejercicios · Ajustes
    exercise/          Nuevo, detalle y edición de ejercicio
    workout/           Sesión activa y resumen
    exercise-picker    Selector de ejercicios (modal)
  components/          UI reutilizable
  db/
    schema.ts          Esquema completo (Drizzle)
    repositories/      Toda la lectura/escritura pasa por aquí
    seed/              Ejercicios incluidos (idempotente, versionado)
  i18n/                i18next: es (por defecto) y en
  lib/                 Unidades, búsqueda, nombres de ejercicio…
  hooks/               Hooks de datos (sesión activa, biblioteca)
  stores/              Zustand (ajustes)
drizzle/               Migraciones SQL generadas (no editar a mano)
```

## Convenciones

- **Pesos siempre en kg** en la base de datos; la conversión a lb ocurre solo en la UI (`src/lib/units.ts`).
- **Fechas** en epoch ms. **IDs** UUID.
- **Ejercicios incluidos**: se identifican por `builtin_key` y su nombre se traduce con `exerciseNames.<key>`. Para añadir uno: entrada en `src/db/seed/exercises.ts` + traducción en `src/i18n/locales/es.ts` + subir `SEED_VERSION`. Un test comprueba que no falten traducciones.
- **Ejercicios archivados**: se ocultan pero no se borran, para no romper el historial.
- **Cambiar el esquema**: editar `schema.ts` → `npm run db:generate` → las migraciones se aplican solas al arrancar la app.

## Estado

- [x] Fase 0: base (router, SQLite + Drizzle + migraciones, i18n, tema claro/oscuro, tests)
- [x] Fase 1: biblioteca de ejercicios (107 incluidos, búsqueda sin tildes, filtros, ejercicios propios, archivar)
- [x] Fase 2: sesión activa (series con peso/reps/tiempo, tipo y RPE; recuperación si se cierra la app; resumen al terminar)
- [x] Fase 3: temporizador de descanso (automático al marcar serie, ±15 s, saltar, notificación local, descanso por ejercicio recordado)
- [x] Fase 4: historial (lista por meses, detalle, editar con deshacer, cambiar fecha/duración, borrar)
- [x] Fase 5: rutinas (editor con series objetivo y descanso, empezar desde rutina, guardar sesión como rutina)
- [x] Fase 6: historial por ejercicio y récords (columna «Anterior», récords calculados del historial, récords nuevos al terminar)
- [x] Fase 7: gráfico de progreso (1RM estimado, peso máximo, volumen, reps o tiempo; rangos 1M/3M/1A/todo; toque para ver cada sesión; tabla de datos)
- [x] Fase 8: pulido (reordenar ejercicios y rutinas arrastrando, exportar JSON/CSV desde Ajustes, estados vacíos con acción)
- [x] Extra: importar copia JSON (fusión sin duplicados) y comparación de cada ejercicio con la vez anterior
