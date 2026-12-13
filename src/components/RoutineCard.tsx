import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text } from 'react-native';

import type { RoutineDetail } from '@/db/repositories/routines';
import { useExerciseName } from '@/lib/exerciseName';
import { radius, spacing, useTheme } from '@/theme';

const MAX_LINES = 4;

export const RoutineCard = memo(function RoutineCard({
  item,
  onPress,
}: {
  item: RoutineDetail;
  onPress: (id: string) => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const displayName = useExerciseName();
  const shown = item.exercises.slice(0, MAX_LINES);
  const hidden = item.exercises.length - shown.length;
  return (
    <Pressable
      onPress={() => onPress(item.routine.id)}
      accessibilityRole="button"
      style={({ pressed }) => [styles.card, { backgroundColor: pressed ? theme.surfaceAlt : theme.surface }]}
    >
      <Text style={[styles.name, { color: theme.text }]} numberOfLines={1}>
        {item.routine.name}
      </Text>
      {shown.map(({ routineExercise, exercise, sets }) => (
        <Text key={routineExercise.id} style={[styles.line, { color: theme.textMuted }]} numberOfLines={1}>
          {sets.length} × {displayName(exercise)}
        </Text>
      ))}
      {hidden > 0 ? (
        <Text style={[styles.line, { color: theme.textMuted, fontStyle: 'italic' }]}>
          {t('history.more', { count: hidden })}
        </Text>
      ) : null}
    </Pressable>
  );
});

const styles = StyleSheet.create({
  card: { borderRadius: radius.lg, padding: spacing.lg, gap: 3 },
  name: { fontSize: 17, fontWeight: '700', marginBottom: spacing.xs },
  line: { fontSize: 14 },
});
