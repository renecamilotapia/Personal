import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Pressable, ScrollView, StyleSheet, Text } from 'react-native';

import { ReorderList, type ReorderItem } from '@/components/ReorderList';
import { db } from '@/db/client';
import {
  getRoutineDetail,
  listRoutines,
  reorderRoutineExercises,
  reorderRoutines,
} from '@/db/repositories/routines';
import { getWorkoutDetail, reorderWorkoutExercises } from '@/db/repositories/workouts';
import { useExerciseName } from '@/lib/exerciseName';
import { spacing, useTheme } from '@/theme';

/**
 * Reordenar arrastrando. Tres usos según los parámetros:
 *   ?workoutId=…  ejercicios de una sesión (activa o en edición)
 *   ?routineId=…  ejercicios de una rutina
 *   (ninguno)     las rutinas de la pantalla de inicio
 * El orden se guarda al pulsar «Guardar»; «Cancelar» no cambia nada.
 */
export default function ReorderScreen() {
  const { workoutId, routineId } = useLocalSearchParams<{ workoutId?: string; routineId?: string }>();
  const { t } = useTranslation();
  const theme = useTheme();
  const displayName = useExerciseName();

  // Foto de la lista al entrar: mientras se reordena no hay otros cambios.
  const [items, setItems] = useState<ReorderItem[]>(() => {
    const sets = (n: number) => t('routines.sets', { count: n });
    if (workoutId) {
      return (getWorkoutDetail(db, workoutId)?.exercises ?? []).map((e) => ({
        id: e.workoutExercise.id,
        title: displayName(e.exercise),
        subtitle: sets(e.sets.length),
      }));
    }
    if (routineId) {
      return (getRoutineDetail(db, routineId)?.exercises ?? []).map((e) => ({
        id: e.routineExercise.id,
        title: displayName(e.exercise),
        subtitle: sets(e.sets.length),
      }));
    }
    return listRoutines(db).map((r) => ({
      id: r.routine.id,
      title: r.routine.name,
      subtitle: r.exercises.map((e) => displayName(e.exercise)).join(', '),
    }));
  });
  const [dragging, setDragging] = useState(false);

  const byId = new Map(items.map((i) => [i.id, i]));
  const reorder = (ids: string[]) => setItems(ids.map((id) => byId.get(id)!).filter(Boolean));

  const save = () => {
    const ids = items.map((i) => i.id);
    const ok = workoutId
      ? reorderWorkoutExercises(db, workoutId, ids)
      : routineId
        ? reorderRoutineExercises(db, routineId, ids)
        : reorderRoutines(db, ids);
    if (!ok) Alert.alert(t('reorder.changed'));
    router.back();
  };

  return (
    <>
      <Stack.Screen
        options={{
          title: workoutId || routineId ? t('reorder.exercises') : t('reorder.routines'),
          headerLeft: () => (
            <Pressable onPress={() => router.back()} accessibilityRole="button" hitSlop={12}>
              <Text style={{ color: theme.primary, fontSize: 17 }}>{t('common.cancel')}</Text>
            </Pressable>
          ),
          headerRight: () => (
            <Pressable onPress={save} accessibilityRole="button" hitSlop={12}>
              <Text style={{ color: theme.primary, fontSize: 17, fontWeight: '600' }}>{t('common.save')}</Text>
            </Pressable>
          ),
        }}
      />
      <ScrollView scrollEnabled={!dragging} contentContainerStyle={styles.content}>
        <Text style={[styles.hint, { color: theme.textMuted }]}>{t('reorder.hint')}</Text>
        <ReorderList items={items} onChange={reorder} onDragActive={setDragging} />
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: spacing.xl },
  hint: { fontSize: 13, padding: spacing.lg, paddingBottom: spacing.sm },
});
