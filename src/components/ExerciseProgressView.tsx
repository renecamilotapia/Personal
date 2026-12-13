import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { db } from '@/db/client';
import { useLiveData } from '@/db/live';
import { STATS_TABLES, getExerciseSessions } from '@/db/repositories/stats';
import type { Exercise } from '@/db/schema';
import { useNow } from '@/hooks/useNow';
import { formatDuration } from '@/lib/duration';
import { formatWorkoutDate } from '@/lib/format';
import {
  PROGRESS_RANGES,
  buildSeries,
  filterRange,
  isWeightMetric,
  metricsFor,
  type ProgressMetric,
  type ProgressRange,
} from '@/lib/progress';
import { fromKg, roundForDisplay } from '@/lib/units';
import { useSettings } from '@/stores/settings';
import { radius, spacing, useTheme } from '@/theme';

import { Chip } from './Chip';
import { EmptyState } from './EmptyState';
import { ProgressChart } from './ProgressChart';

const DAY = 24 * 60 * 60 * 1000;

/** Pestaña «Gráfico» del detalle de ejercicio. */
export function ExerciseProgressView({ exercise }: { exercise: Exercise }) {
  const { t, i18n } = useTranslation();
  const theme = useTheme();
  const unit = useSettings((s) => s.weightUnit);
  const locale = i18n.language;

  const metrics = metricsFor(exercise.logType);
  const [metricState, setMetric] = useState<ProgressMetric>(metrics[0]!);
  // Si el tipo de registro del ejercicio cambia, la métrica guardada puede no aplicar.
  const metric = metrics.includes(metricState) ? metricState : metrics[0]!;
  const [range, setRange] = useState<ProgressRange>('3m');
  const [selected, setSelected] = useState<number | null>(null);
  const [showData, setShowData] = useState(false);

  const sessions = useLiveData(() => getExerciseSessions(db, exercise.id), STATS_TABLES, exercise.id);
  const now = useNow(60 * 60 * 1000);
  // Sin useMemo manual: el React Compiler ya memoiza estos cálculos.
  const allPoints = buildSeries(sessions, metric);
  const points = filterRange(allPoints, range, now);

  const weight = isWeightMetric(metric);
  // Valores en la unidad de visualización: el gráfico no sabe de kg/lb.
  const chartPoints = points.map((p) => ({ ts: p.ts, value: weight ? fromKg(p.value, unit) : p.value }));

  const formatNumber = (v: number) =>
    roundForDisplay(metric === 'sessionVolume' ? Math.round(v) : v).toLocaleString(locale, {
      maximumFractionDigits: metric === 'sessionVolume' ? 0 : 1,
    });
  const formatValue = (v: number) => {
    if (weight) return `${formatNumber(v)} ${unit}`;
    if (metric === 'maxDuration') return formatDuration(v);
    return t('progress.repsValue', { count: v });
  };
  const formatTick = (v: number) => (metric === 'maxDuration' ? formatDuration(v) : formatNumber(v));

  const first = chartPoints[0];
  const last = chartPoints[chartPoints.length - 1];
  const longSpan = first && last ? last.ts - first.ts > 300 * DAY : false;
  const formatShortDate = (ts: number) =>
    new Date(ts).toLocaleDateString(locale, {
      day: 'numeric',
      month: 'short',
      ...(longSpan ? { year: '2-digit' } : {}),
    });

  const selIndex = selected != null && selected < chartPoints.length ? selected : null;
  const shown = selIndex != null ? chartPoints[selIndex] : last;

  const changeTo = setSelected;

  if (!allPoints.length) {
    return <EmptyState icon="trending-up-outline" message={t('progress.empty')} />;
  }

  let change: string | null = null;
  if (shown && first && shown !== first) {
    const diff = shown.value - first.value;
    const sign = diff > 0 ? '+' : diff < 0 ? '−' : '±';
    change = t('progress.change', {
      sign,
      value: formatValue(Math.abs(diff)),
      date: formatShortDate(first.ts),
    });
  }

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <View style={styles.chips}>
        {metrics.map((m) => (
          <Chip
            key={m}
            label={t(`progress.metrics.${m}`)}
            selected={m === metric}
            onPress={() => {
              setMetric(m);
              changeTo(null);
            }}
          />
        ))}
      </View>

      <View style={[styles.card, { backgroundColor: theme.surface }]}>
        <View style={styles.readout} accessibilityLiveRegion="polite">
          <Text style={[styles.readoutLabel, { color: theme.textMuted }]}>
            {selIndex != null ? t('progress.selected') : t('progress.latest')}
            {shown ? ` · ${formatShortDate(shown.ts)}` : ''}
          </Text>
          <Text style={[styles.readoutValue, { color: theme.text }]}>{shown ? formatValue(shown.value) : '–'}</Text>
          {change ? <Text style={[styles.change, { color: theme.textMuted }]}>{change}</Text> : null}
        </View>

        {chartPoints.length ? (
          <ProgressChart
            points={chartPoints}
            selectedIndex={selIndex}
            onSelect={changeTo}
            formatTick={formatTick}
            formatDate={formatShortDate}
            accessibilityLabel={t('progress.chartLabel', {
              metric: t(`progress.metrics.${metric}`),
              count: chartPoints.length,
              first: first ? formatShortDate(first.ts) : '',
              last: last ? formatShortDate(last.ts) : '',
            })}
          />
        ) : (
          <Text style={[styles.note, { color: theme.textMuted }]}>{t('progress.emptyRange')}</Text>
        )}

        {chartPoints.length === 1 ? (
          <Text style={[styles.note, { color: theme.textMuted }]}>{t('progress.onePoint')}</Text>
        ) : chartPoints.length > 1 ? (
          <Text style={[styles.note, { color: theme.textMuted }]}>{t('progress.hint')}</Text>
        ) : null}

        <View style={[styles.chips, styles.ranges]}>
          {PROGRESS_RANGES.map((r) => (
            <Chip
              key={r}
              label={t(`progress.ranges.${r}`)}
              selected={r === range}
              onPress={() => {
                setRange(r);
                changeTo(null);
              }}
            />
          ))}
        </View>
      </View>

      {points.length ? (
        <View style={[styles.card, { backgroundColor: theme.surface }]}>
          <Pressable
            onPress={() => setShowData((v) => !v)}
            accessibilityRole="button"
            accessibilityState={{ expanded: showData }}
            hitSlop={8}
          >
            <Text style={[styles.toggle, { color: theme.primary }]}>
              {showData ? t('progress.hideData') : t('progress.showData')}
            </Text>
          </Pressable>
          {showData
            ? [...points].reverse().map((p, i) => (
                <Pressable
                  key={p.workoutId}
                  onPress={() => router.push(`/workout/${p.workoutId}`)}
                  accessibilityRole="button"
                  style={({ pressed }) => [
                    styles.row,
                    i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.border },
                    pressed && { opacity: 0.6 },
                  ]}
                >
                  <Text style={[styles.rowDate, { color: theme.text }]} numberOfLines={1}>
                    {formatWorkoutDate(p.ts, locale)}
                  </Text>
                  <Text style={[styles.rowValue, { color: theme.text }]}>
                    {formatValue(weight ? fromKg(p.value, unit) : p.value)}
                  </Text>
                </Pressable>
              ))
            : null}
        </View>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.lg },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  ranges: { justifyContent: 'center' },
  card: { borderRadius: radius.lg, padding: spacing.lg, gap: spacing.md },
  readout: { gap: 2 },
  readoutLabel: { fontSize: 13 },
  readoutValue: { fontSize: 28, fontWeight: '700', fontVariant: ['tabular-nums'] },
  change: { fontSize: 13, fontVariant: ['tabular-nums'] },
  note: { fontSize: 13, textAlign: 'center' },
  toggle: { fontSize: 15, fontWeight: '600' },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md, paddingVertical: spacing.sm },
  rowDate: { flex: 1, fontSize: 15 },
  rowValue: { fontSize: 15, fontWeight: '600', fontVariant: ['tabular-nums'] },
});
