import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import type { ExerciseComparison } from '@/db/repositories/stats';
import { formatDuration } from '@/lib/duration';
import { isWeightMetric, type ProgressMetric } from '@/lib/progress';
import { fromKg, type WeightUnit } from '@/lib/units';
import { useTheme } from '@/theme';

/** Valor de una métrica para mostrar: kg/lb con 1 decimal, tiempo o reps. */
export function useMetricFormatter(unit: WeightUnit) {
  const { t, i18n } = useTranslation();
  return (metric: ProgressMetric, value: number) => {
    if (isWeightMetric(metric)) {
      const v = fromKg(value, unit);
      const digits = metric === 'sessionVolume' ? 0 : 1;
      return `${v.toLocaleString(i18n.language, { maximumFractionDigits: digits })} ${unit}`;
    }
    if (metric === 'maxDuration') return formatDuration(value);
    return t('progress.repsValue', { count: Math.round(value) });
  };
}

/**
 * «1RM estimado: 122,5 kg  ▲ +2,5 kg vs. 5 ene». La flecha (además del
 * signo) indica la dirección sin depender del color; una bajada no se pinta
 * en rojo: es normal tener días peores.
 */
export function ComparisonLine({ comparison, unit }: { comparison: ExerciseComparison; unit: WeightUnit }) {
  const { t, i18n } = useTranslation();
  const theme = useTheme();
  const format = useMetricFormatter(unit);
  const { metric, current, previous, previousStartedAt } = comparison;

  const diff = current - previous;
  // Diferencias de redondeo (p. ej. conversión a lb) cuentan como iguales.
  const same = Math.abs(diff) < (isWeightMetric(metric) ? 0.05 : 0.5);
  const date = new Date(previousStartedAt).toLocaleDateString(i18n.language, { day: 'numeric', month: 'short' });
  const delta = same
    ? t('progress.sameAs', { date })
    : t('progress.vsPrevious', { sign: diff > 0 ? '+' : '−', delta: format(metric, Math.abs(diff)), date });

  return (
    <View style={styles.row} accessible accessibilityLabel={`${t(`progress.metrics.${metric}`)}: ${format(metric, current)}. ${delta}`}>
      <Text style={[styles.text, { color: theme.textMuted }]} numberOfLines={1}>
        {t(`progress.metrics.${metric}`)}: <Text style={{ color: theme.text }}>{format(metric, current)}</Text>
      </Text>
      <View style={styles.delta}>
        <Ionicons
          name={same ? 'remove' : diff > 0 ? 'arrow-up' : 'arrow-down'}
          size={14}
          color={!same && diff > 0 ? theme.success : theme.textMuted}
        />
        <Text style={[styles.text, { color: theme.textMuted }]}>{delta}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 8, rowGap: 2 },
  text: { fontSize: 13, fontVariant: ['tabular-nums'] },
  delta: { flexDirection: 'row', alignItems: 'center', gap: 2 },
});
