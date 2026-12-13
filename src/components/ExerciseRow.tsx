import { Ionicons } from '@expo/vector-icons';
import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { Exercise } from '@/db/schema';
import { radius, spacing, useTheme } from '@/theme';

interface Props {
  exercise: Exercise;
  displayName: string;
  onPress: (id: string) => void;
}

export const ExerciseRow = memo(function ExerciseRow({ exercise, displayName, onPress }: Props) {
  const theme = useTheme();
  const { t } = useTranslation();
  return (
    <Pressable
      onPress={() => onPress(exercise.id)}
      accessibilityRole="button"
      style={({ pressed }) => [styles.row, { backgroundColor: pressed ? theme.surfaceAlt : theme.surface }]}
    >
      <View style={styles.text}>
        <Text style={[styles.name, { color: theme.text }]} numberOfLines={2}>
          {displayName}
        </Text>
        <Text style={[styles.meta, { color: theme.textMuted }]}>
          {t(`muscleGroups.${exercise.muscleGroup}`)} · {t(`equipment.${exercise.equipment}`)}
        </Text>
      </View>
      {exercise.isCustom ? (
        <View style={[styles.badge, { backgroundColor: theme.surfaceAlt }]}>
          <Text style={[styles.badgeText, { color: theme.textMuted }]}>{t('exercises.custom')}</Text>
        </View>
      ) : null}
      {exercise.archivedAt ? <Ionicons name="archive-outline" size={18} color={theme.textMuted} /> : null}
      <Ionicons name="chevron-forward" size={18} color={theme.textMuted} />
    </Pressable>
  );
});

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  text: { flex: 1, gap: 2 },
  name: { fontSize: 16, fontWeight: '500' },
  meta: { fontSize: 13 },
  badge: { paddingHorizontal: spacing.sm, paddingVertical: 2, borderRadius: radius.sm },
  badgeText: { fontSize: 11, fontWeight: '600', textTransform: 'uppercase' },
});
