import '@/i18n';

import { migrate } from 'drizzle-orm/expo-sqlite/migrator';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { RestTimerController } from '@/components/RestTimerController';
import { db } from '@/db/client';
import { seedBuiltinExercises } from '@/db/seed';
import { configureNotifications } from '@/lib/notifications';
import { useRestTimer } from '@/stores/restTimer';
import { useSettings } from '@/stores/settings';
import { spacing, useTheme } from '@/theme';

import migrations from '../../drizzle/migrations';

configureNotifications();

/** Migraciones → seed → ajustes. Hasta terminar no se monta la navegación. */
function useBoot() {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    migrate(db, migrations)
      .then(() => {
        seedBuiltinExercises(db);
        useSettings.getState().hydrate(db);
        useRestTimer.getState().hydrate(db);
        setReady(true);
      })
      .catch((e: unknown) => setError(e instanceof Error ? e : new Error(String(e))));
  }, []);

  return { ready, error };
}

export default function RootLayout() {
  const theme = useTheme();
  const { t } = useTranslation();
  const { ready, error } = useBoot();

  if (error) {
    return (
      <View style={[styles.center, { backgroundColor: theme.background }]}>
        <Text style={[styles.errorTitle, { color: theme.danger }]}>{t('boot.error')}</Text>
        <Text style={{ color: theme.textMuted }}>{error.message}</Text>
      </View>
    );
  }
  if (!ready) {
    return (
      <View style={[styles.center, { backgroundColor: theme.background }]}>
        <ActivityIndicator color={theme.primary} />
      </View>
    );
  }

  return (
    <>
      <StatusBar style="auto" />
      <RestTimerController />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: theme.surface },
          headerTintColor: theme.primary,
          headerTitleStyle: { color: theme.text },
          contentStyle: { backgroundColor: theme.background },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="exercise/new" options={{ presentation: 'modal', title: t('exerciseForm.newTitle') }} />
        <Stack.Screen name="exercise/[id]/index" options={{ title: '' }} />
        <Stack.Screen
          name="exercise/[id]/edit"
          options={{ presentation: 'modal', title: t('exerciseForm.editTitle') }}
        />
        <Stack.Screen
          name="workout/active"
          options={{ presentation: 'fullScreenModal', gestureEnabled: false }}
        />
        <Stack.Screen name="workout/[id]/index" options={{ title: '' }} />
        <Stack.Screen
          name="workout/[id]/edit"
          options={{ presentation: 'fullScreenModal', gestureEnabled: false }}
        />
        <Stack.Screen name="routine/[id]/index" options={{ title: '' }} />
        <Stack.Screen
          name="routine/[id]/edit"
          options={{ presentation: 'fullScreenModal', gestureEnabled: false }}
        />
        <Stack.Screen
          name="reorder"
          // Sin gesto de cierre: chocaría con arrastrar filas hacia abajo.
          options={{ presentation: 'modal', gestureEnabled: false }}
        />
        <Stack.Screen name="exercise-picker" options={{ presentation: 'modal', title: t('picker.title') }} />
        <Stack.Screen
          name="workout/summary/[id]"
          options={{ presentation: 'modal', title: '', headerShown: false }}
        />
      </Stack>
    </>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl, gap: spacing.sm },
  errorTitle: { fontSize: 17, fontWeight: '600' },
});
