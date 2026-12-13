import { Ionicons } from '@expo/vector-icons';
import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { HistoryItem } from '@/db/repositories/history';
import { formatDuration } from '@/lib/duration';
import { useExerciseName } from '@/lib/exerciseName';
import { formatSetSummary, formatTime, formatWorkoutDate } from '@/lib/format';
import { formatWeight, type WeightUnit } from '@/lib/units';
import { radius, spacing, useTheme } from '@/theme';

const MAX_LINES = 5;

interface Props {
  item: HistoryItem;
  unit: WeightUnit;
  onPress: (id: string) => void;
}

export const HistoryCard = memo(function HistoryCard({ item, unit, onPress }: Props) {
  const theme = useTheme();
  const { t, i18n } = useTranslation();
  const displayName = useExerciseName();
  const { workout } = item;
  const lang = i18n.language;
  const duration = ((workout.finishedAt ?? workout.startedAt) - workout.startedAt) / 1000;
  const shown = item.exercises.slice(0, MAX_LINES);
  const hidden = item.exercises.length - shown.length;

  return (
    <Pressable
      onPress={() => onPress(workout.id)}
      accessibilityRole="button"
      style={({ pressed }) => [styles.card, { backgroundColor: pressed ? theme.surfaceAlt : theme.surface }]}
    >
      <Text style={[styles.name, { color: theme.text }]} numberOfLines={1}>
        {workout.name}
      </Text>
      <Text style={[styles.date, { color: theme.textMuted }]}>
        {formatWorkoutDate(workout.startedAt, lang)} · {formatTime(workout.startedAt, lang)}
      </Text>

      <View style={styles.stats}>
        <Stat icon="time-outline" text={formatDuration(duration)} />
        <Stat icon="barbell-outline" text={formatWeight(item.volumeKg, unit, lang)} />
        <Stat icon="checkmark-done-outline" text={String(item.setCount)} />
      </View>

      <View style={styles.lines}>
        {shown.map((line, i) => (
          <View key={`${line.exercise.id}-${i}`} style={styles.line}>
            <Text style={[styles.lineName, { color: theme.text }]} numberOfLines={1}>
              {line.setCount} × {displayName(line.exercise)}
            </Text>
            {line.bestSet ? (
              <Text style={[styles.best, { color: theme.textMuted }]} numberOfLines={1}>
                {formatSetSummary(line.bestSet, line.exercise.logType, unit, lang)}
              </Text>
            ) : null}
          </View>
        ))}
        {hidden > 0 ? (
          <Text style={[styles.more, { color: theme.textMuted }]}>{t('history.more', { count: hidden })}</Text>
        ) : null}
      </View>
    </Pressable>
  );
});

function Stat({ icon, text }: { icon: React.ComponentProps<typeof Ionicons>['name']; text: string }) {
  const theme = useTheme();
  return (
    <View style={styles.stat}>
      <Ionicons name={icon} size={15} color={theme.textMuted} />
      <Text style={{ color: theme.textMuted, fontSize: 14 }}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.lg, padding: spacing.lg, gap: spacing.xs },
  name: { fontSize: 17, fontWeight: '700' },
  date: { fontSize: 13 },
  stats: { flexDirection: 'row', gap: spacing.lg, marginTop: spacing.xs },
  stat: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  lines: { marginTop: spacing.sm, gap: 4 },
  line: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md },
  lineName: { flex: 1, fontSize: 14 },
  best: { fontSize: 14, fontVariant: ['tabular-nums'] },
  more: { fontSize: 13, fontStyle: 'italic' },
});
