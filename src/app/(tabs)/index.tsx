import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { ElapsedTime } from '@/components/ElapsedTime';
import { EmptyState } from '@/components/EmptyState';
import { db } from '@/db/client';
import { startEmptyWorkout } from '@/db/repositories/workouts';
import { useActiveWorkout } from '@/hooks/useActiveWorkout';
import { timeOfDay } from '@/lib/workoutStats';
import { radius, spacing, useTheme } from '@/theme';

export default function WorkoutScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  const active = useActiveWorkout();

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

      {/* Fase 5: rutinas */}
      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: theme.text }]}>{t('workout.routines')}</Text>
        <EmptyState icon="clipboard-outline" message={t('workout.noRoutines')} />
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
  section: { marginTop: spacing.xl, gap: spacing.sm },
  sectionTitle: { fontSize: 20, fontWeight: '700' },
});
