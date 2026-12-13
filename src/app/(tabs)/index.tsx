import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { spacing, useTheme } from '@/theme';

// Fase 2 (sesión activa) y fase 5 (rutinas) llenan esta pantalla.
export default function WorkoutScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Button title={t('workout.startEmpty')} onPress={() => {}} disabled />
      <Text style={[styles.hint, { color: theme.textMuted }]}>{t('common.comingSoon')}</Text>
      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: theme.text }]}>{t('workout.routines')}</Text>
        <EmptyState icon="clipboard-outline" message={t('workout.noRoutines')} />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.sm },
  hint: { textAlign: 'center', fontSize: 13 },
  section: { marginTop: spacing.xl, gap: spacing.sm },
  sectionTitle: { fontSize: 20, fontWeight: '700' },
});
