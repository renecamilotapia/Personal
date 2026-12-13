import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useActiveWorkout } from '@/hooks/useActiveWorkout';
import { useNow } from '@/hooks/useNow';
import { formatDuration } from '@/lib/duration';
import { remainingSeconds } from '@/lib/restTimer';
import { useRestTimer } from '@/stores/restTimer';
import { spacing, useTheme } from '@/theme';

import { ElapsedTime } from './ElapsedTime';

/** Barra sobre las pestañas mientras hay una sesión minimizada. */
export function ActiveWorkoutBar() {
  const active = useActiveWorkout();
  const theme = useTheme();
  const { t } = useTranslation();
  const timer = useRestTimer((s) => s.timer);
  const now = useNow(500, timer != null);
  if (!active) return null;
  return (
    <Pressable
      onPress={() => router.push('/workout/active')}
      accessibilityRole="button"
      accessibilityLabel={`${t('workout.inProgress')}: ${active.name}`}
      style={({ pressed }) => [
        styles.bar,
        { backgroundColor: theme.primary, opacity: pressed ? 0.85 : 1 },
      ]}
    >
      <Ionicons name="chevron-up" size={18} color={theme.primaryText} />
      <View style={styles.text}>
        <Text style={[styles.name, { color: theme.primaryText }]} numberOfLines={1}>
          {active.name}
        </Text>
      </View>
      {timer ? (
        <Text style={[styles.time, { color: theme.primaryText }]}>
          {t('rest.title')} {formatDuration(remainingSeconds(timer, now))}
        </Text>
      ) : (
        <ElapsedTime startedAt={active.startedAt} style={[styles.time, { color: theme.primaryText }]} />
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  text: { flex: 1 },
  name: { fontSize: 15, fontWeight: '600' },
  time: { fontSize: 15, fontWeight: '600' },
});
