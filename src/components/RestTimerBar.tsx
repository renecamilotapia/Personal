import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useNow } from '@/hooks/useNow';
import { formatDuration } from '@/lib/duration';
import { REST_ADJUST_STEP, progress, remainingSeconds } from '@/lib/restTimer';
import { useRestTimer } from '@/stores/restTimer';
import { radius, spacing, useTheme } from '@/theme';

/** Panel inferior de la sesión activa mientras corre el descanso. */
export function RestTimerBar() {
  const theme = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const timer = useRestTimer((s) => s.timer);
  const { adjust, stop } = useRestTimer.getState();
  const now = useNow(250, timer != null);
  if (!timer) return null;

  const remaining = remainingSeconds(timer, now);
  const pct = progress(timer, now);

  return (
    <View
      style={[styles.container, { backgroundColor: theme.surface, borderTopColor: theme.border, paddingBottom: insets.bottom + spacing.sm }]}
      accessibilityLiveRegion="polite"
    >
      <View style={[styles.track, { backgroundColor: theme.surfaceAlt }]}>
        <View style={[styles.fill, { backgroundColor: theme.primary, width: `${pct * 100}%` }]} />
      </View>
      <View style={styles.row}>
        <Pressable
          onPress={() => adjust(-REST_ADJUST_STEP)}
          accessibilityRole="button"
          accessibilityLabel={t('rest.subtractLabel')}
          style={[styles.button, { backgroundColor: theme.surfaceAlt }]}
        >
          <Text style={[styles.buttonText, { color: theme.text }]}>{t('rest.subtract')}</Text>
        </Pressable>
        <View style={styles.center}>
          <Text style={[styles.label, { color: theme.textMuted }]}>{t('rest.title')}</Text>
          <Text style={[styles.time, { color: theme.text }]} accessibilityRole="timer">
            {formatDuration(remaining)}
          </Text>
        </View>
        <Pressable
          onPress={() => adjust(REST_ADJUST_STEP)}
          accessibilityRole="button"
          accessibilityLabel={t('rest.addLabel')}
          style={[styles.button, { backgroundColor: theme.surfaceAlt }]}
        >
          <Text style={[styles.buttonText, { color: theme.text }]}>{t('rest.add')}</Text>
        </Pressable>
        <Pressable
          onPress={stop}
          accessibilityRole="button"
          style={[styles.button, { backgroundColor: theme.primary }]}
        >
          <Text style={[styles.buttonText, { color: theme.primaryText }]}>{t('rest.skip')}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: spacing.sm, paddingHorizontal: spacing.md, gap: spacing.sm },
  track: { height: 4, borderRadius: 2, overflow: 'hidden' },
  fill: { height: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  center: { flex: 1, alignItems: 'center' },
  label: { fontSize: 12, fontWeight: '600', textTransform: 'uppercase' },
  time: { fontSize: 28, fontWeight: '800', fontVariant: ['tabular-nums'] },
  button: { paddingHorizontal: spacing.md, paddingVertical: spacing.sm + 2, borderRadius: radius.md, minWidth: 64, alignItems: 'center' },
  buttonText: { fontSize: 15, fontWeight: '700' },
});
