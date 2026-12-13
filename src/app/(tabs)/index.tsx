import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { ElapsedTime } from '@/components/ElapsedTime';
import { EmptyState } from '@/components/EmptyState';
import { RoutineCard } from '@/components/RoutineCard';
import { db } from '@/db/client';
import { createRoutine } from '@/db/repositories/routines';
import { startEmptyWorkout } from '@/db/repositories/workouts';
import { useActiveWorkout } from '@/hooks/useActiveWorkout';
import { useRoutines } from '@/hooks/useRoutines';
import { timeOfDay } from '@/lib/workoutStats';
import { radius, spacing, useTheme } from '@/theme';

export default function WorkoutScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  const active = useActiveWorkout();
  const routines = useRoutines();

  const newRoutine = () => {
    const id = createRoutine(db, t('routines.newName'));
    router.push({ pathname: '/routine/[id]/edit', params: { id, isNew: '1' } });
  };

  const start = () => {
    startEmptyWorkout(db, t(`workout.defaultName.${timeOfDay(new Date())}`));
    router.push('/workout/active');
  };

  return (
    <ScrollView contentContainerStyle={styles.content}>
      {active ? (
        <View style={[styles.activeCard, { backgroundColor: theme.surface, borderColor: theme.primary }]}>
          <Text style={[styles.activeLabel, { color: theme.primary }]}>{t('workout.inProgress')}</Text>
          <Text style={[styles.activeName, { color: theme.text }]}>{active.name}</Text>
          <ElapsedTime startedAt={active.startedAt} style={[styles.activeTime, { color: theme.textMuted }]} />
          <Button title={t('workout.continue')} onPress={() => router.push('/workout/active')} />
        </View>
      ) : (
        <Button title={t('workout.startEmpty')} onPress={start} />
      )}

      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>{t('workout.routines')}</Text>
          {routines.length > 1 ? (
            <Pressable
              onPress={() => router.push('/reorder')}
              accessibilityRole="button"
              accessibilityLabel={t('reorder.routines')}
              hitSlop={12}
              style={styles.reorderButton}
            >
              <Ionicons name="swap-vertical" size={20} color={theme.primary} />
            </Pressable>
          ) : null}
          <Pressable
            onPress={newRoutine}
            accessibilityRole="button"
            accessibilityLabel={t('routines.new')}
            hitSlop={12}
            style={styles.newButton}
          >
            <Ionicons name="add" size={20} color={theme.primary} />
            <Text style={{ color: theme.primary, fontSize: 15, fontWeight: '600' }}>{t('routines.new')}</Text>
          </Pressable>
        </View>
        {routines.length === 0 ? (
          <EmptyState icon="clipboard-outline" message={t('workout.noRoutines')} />
        ) : (
          routines.map((r) => (
            <RoutineCard key={r.routine.id} item={r} onPress={(id) => router.push(`/routine/${id}`)} />
          ))
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.sm },
  activeCard: { borderRadius: radius.lg, borderWidth: 2, padding: spacing.lg, gap: spacing.sm },
  activeLabel: { fontSize: 13, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5 },
  activeName: { fontSize: 20, fontWeight: '700' },
  activeTime: { fontSize: 15, marginBottom: spacing.sm },
  section: { marginTop: spacing.xl, gap: spacing.md },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  reorderButton: { marginLeft: 'auto', marginRight: spacing.lg },
  newButton: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  sectionTitle: { fontSize: 20, fontWeight: '700' },
});
