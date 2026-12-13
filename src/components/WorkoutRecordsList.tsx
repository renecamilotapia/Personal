import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import type { WorkoutRecord } from '@/db/repositories/stats';
import { useExerciseName } from '@/lib/exerciseName';
import { formatRecordValue } from '@/lib/records';
import { useSettings } from '@/stores/settings';
import { radius, spacing, useTheme } from '@/theme';

/** Lista de récords batidos en una sesión (resumen y detalle). */
export function WorkoutRecordsList({ records }: { records: readonly WorkoutRecord[] }) {
  const { t, i18n } = useTranslation();
  const theme = useTheme();
  const unit = useSettings((s) => s.weightUnit);
  const displayName = useExerciseName();
  if (!records.length) return null;
  return (
    <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.warning }]}>
      <View style={styles.header}>
        <Ionicons name="trophy" size={20} color={theme.warning} />
        <Text style={[styles.title, { color: theme.text }]}>
          {t('records.newRecords')} ({records.length})
        </Text>
      </View>
      {records.map((r) => (
        <View key={`${r.exercise.id}-${r.kind}`} style={styles.row}>
          <Text style={[styles.name, { color: theme.text }]} numberOfLines={1}>
            {displayName(r.exercise)}
          </Text>
          <Text style={[styles.detail, { color: theme.textMuted }]}>
            {t(`records.kinds.${r.kind}`)}: {formatRecordValue(r.kind, r.record.value, unit, i18n.language)}
          </Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.lg, borderWidth: 2, padding: spacing.lg, gap: spacing.sm },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  title: { fontSize: 17, fontWeight: '800' },
  row: { gap: 2 },
  name: { fontSize: 15, fontWeight: '600' },
  detail: { fontSize: 14 },
});
