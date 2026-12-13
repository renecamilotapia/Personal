import { router } from 'expo-router';
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { db } from '@/db/client';
import { useLiveData } from '@/db/live';
import { STATS_TABLES, getExerciseSessions, type ExerciseSession } from '@/db/repositories/stats';
import type { Exercise } from '@/db/schema';
import { formatSetSummary, formatWorkoutDate } from '@/lib/format';
import { setLabels } from '@/lib/workoutStats';
import { useSettings } from '@/stores/settings';
import { radius, spacing, useTheme } from '@/theme';

import { EmptyState } from './EmptyState';

/** Todas las sesiones en que hiciste el ejercicio, con sus series. */
export function ExerciseHistoryList({ exercise }: { exercise: Exercise }) {
  const { t, i18n } = useTranslation();
  const theme = useTheme();
  const unit = useSettings((s) => s.weightUnit);
  const sessions = useLiveData(
    () => getExerciseSessions(db, exercise.id).filter((s) => s.sets.length),
    STATS_TABLES,
    exercise.id,
  );

  const renderItem = useCallback(
    ({ item }: { item: ExerciseSession }) => {
      const labels = setLabels(item.sets);
      return (
        <Pressable
          onPress={() => router.push(`/workout/${item.workoutId}`)}
          accessibilityRole="button"
          style={({ pressed }) => [styles.card, { backgroundColor: pressed ? theme.surfaceAlt : theme.surface }]}
        >
          <Text style={[styles.title, { color: theme.text }]} numberOfLines={1}>
            {item.workoutName}
          </Text>
          <Text style={[styles.date, { color: theme.textMuted }]}>{formatWorkoutDate(item.startedAt, i18n.language)}</Text>
          {item.sets.map((s, i) => (
            <View key={s.id} style={styles.setRow}>
              <Text style={[styles.label, { color: theme.textMuted }]}>{labels[i]}</Text>
              <Text style={[styles.set, { color: theme.text }]}>
                {formatSetSummary(s, exercise.logType, unit, i18n.language)}
              </Text>
            </View>
          ))}
        </Pressable>
      );
    },
    [exercise.logType, unit, i18n.language, theme],
  );

  return (
    <FlatList
      data={sessions}
      keyExtractor={(s) => s.workoutId}
      renderItem={renderItem}
      contentContainerStyle={styles.content}
      ItemSeparatorComponent={() => <View style={{ height: spacing.md }} />}
      ListEmptyComponent={<EmptyState icon="time-outline" message={t('records.historyEmpty')} />}
    />
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg },
  card: { borderRadius: radius.lg, padding: spacing.lg, gap: 4 },
  title: { fontSize: 16, fontWeight: '700' },
  date: { fontSize: 13, marginBottom: spacing.xs },
  setRow: { flexDirection: 'row', gap: spacing.md },
  label: { width: 22, fontSize: 14, fontWeight: '700', textAlign: 'center' },
  set: { fontSize: 14, fontVariant: ['tabular-nums'] },
});
