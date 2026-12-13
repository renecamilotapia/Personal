import { router } from 'expo-router';
import { useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { SectionList, StyleSheet, Text, View } from 'react-native';

import { EmptyState } from '@/components/EmptyState';
import { HistoryCard } from '@/components/HistoryCard';
import { db } from '@/db/client';
import { useLiveData } from '@/db/live';
import { HISTORY_TABLES, listFinishedWorkouts, type HistoryItem } from '@/db/repositories/history';
import { formatMonth, groupByMonth } from '@/lib/format';
import { useSettings } from '@/stores/settings';
import { spacing, useTheme } from '@/theme';

export default function HistoryScreen() {
  const { t, i18n } = useTranslation();
  const theme = useTheme();
  const unit = useSettings((s) => s.weightUnit);
  const items = useLiveData(() => listFinishedWorkouts(db), HISTORY_TABLES);
  const sections = useMemo(() => groupByMonth(items, (i) => i.workout.startedAt), [items]);

  const open = useCallback((id: string) => router.push(`/workout/${id}`), []);
  const renderItem = useCallback(
    ({ item }: { item: HistoryItem }) => <HistoryCard item={item} unit={unit} onPress={open} />,
    [unit, open],
  );

  if (!items.length) {
    return (
      <View style={styles.empty}>
        <EmptyState
          icon="time-outline"
          message={t('history.empty')}
          action={{ label: t('history.goTrain'), onPress: () => router.navigate('/') }}
        />
      </View>
    );
  }

  return (
    <SectionList
      sections={sections}
      keyExtractor={(i) => i.workout.id}
      renderItem={renderItem}
      contentContainerStyle={styles.content}
      stickySectionHeadersEnabled={false}
      ItemSeparatorComponent={() => <View style={{ height: spacing.md }} />}
      renderSectionHeader={({ section }) => (
        <View style={styles.header}>
          <Text style={[styles.month, { color: theme.text }]}>{formatMonth(section.ts, i18n.language)}</Text>
          <Text style={[styles.count, { color: theme.textMuted }]}>
            {t('history.workouts', { count: section.data.length })}
          </Text>
        </View>
      )}
    />
  );
}

const styles = StyleSheet.create({
  empty: { flex: 1, justifyContent: 'center' },
  content: { padding: spacing.lg, paddingTop: 0 },
  header: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    paddingTop: spacing.lg,
    paddingBottom: spacing.sm,
  },
  month: { fontSize: 20, fontWeight: '800' },
  count: { fontSize: 13 },
});
