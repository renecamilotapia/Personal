import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { spacing, useTheme } from '@/theme';

import { Button } from './Button';

interface Props {
  icon: ComponentProps<typeof Ionicons>['name'];
  message: string;
  /** Botón opcional para salir del estado vacío. */
  action?: { label: string; onPress: () => void };
}

export function EmptyState({ icon, message, action }: Props) {
  const theme = useTheme();
  return (
    <View style={styles.container}>
      <Ionicons name={icon} size={40} color={theme.textMuted} />
      <Text style={[styles.message, { color: theme.textMuted }]}>{message}</Text>
      {action ? <Button title={action.label} onPress={action.onPress} variant="secondary" /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: 'center', justifyContent: 'center', padding: spacing.xl, gap: spacing.md },
  message: { fontSize: 15, textAlign: 'center' },
});
