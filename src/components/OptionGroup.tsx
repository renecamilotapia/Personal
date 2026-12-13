import { StyleSheet, Text, View } from 'react-native';

import { spacing, useTheme } from '@/theme';

import { Chip } from './Chip';

interface Props<T extends string> {
  label?: string;
  options: readonly T[];
  value: T | null;
  onChange: (value: T) => void;
  getLabel: (value: T) => string;
}

/** Selector de una opción con chips que se ajustan a varias líneas. */
export function OptionGroup<T extends string>({ label, options, value, onChange, getLabel }: Props<T>) {
  const theme = useTheme();
  return (
    <View style={styles.container}>
      {label ? <Text style={[styles.label, { color: theme.textMuted }]}>{label}</Text> : null}
      <View style={styles.wrap} accessibilityRole="radiogroup">
        {options.map((opt) => (
          <Chip key={opt} label={getLabel(opt)} selected={opt === value} onPress={() => onChange(opt)} />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.sm },
  label: { fontSize: 13, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.5 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
