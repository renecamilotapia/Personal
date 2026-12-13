import { Ionicons } from '@expo/vector-icons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ActionSheet } from '@/components/ActionSheet';
import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { db } from '@/db/client';
import { deleteRoutine } from '@/db/repositories/routines';
import { startRoutine, useRoutineDetail } from '@/hooks/useRoutines';
import { useExerciseName } from '@/lib/exerciseName';
import { formatSetSummary } from '@/lib/format';
import { setLabels } from '@/lib/workoutStats';
import { useSettings } from '@/stores/settings';
import { radius, spacing, useTheme } from '@/theme';

export default function RoutinePreviewScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, i18n } = useTranslation();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const unit = useSettings((s) => s.weightUnit);
  const displayName = useExerciseName();
  const detail = useRoutineDetail(id);
  const [menuOpen, setMenuOpen] = useState(false);
  const [deleted, setDeleted] = useState(false);

  if (deleted) return null;
  if (!detail) return <EmptyState icon="alert-circle-outline" message={t('routines.notFound')} />;
  const { routine, exercises } = detail;

  const confirmDelete = () =>
    Alert.alert(t('routines.deleteTitle', { name: routine.name }), t('routines.deleteMessage'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () => {
          setDeleted(true);
          deleteRoutine(db, routine.id);
          router.back();
        },
      },
    ]);

  return (
    <>
      <Stack.Screen
        options={{
          title: '',
          headerRight: () => (
            <Pressable
              onPress={() => setMenuOpen(true)}
              accessibilityRole="button"
              accessibilityLabel={t('routines.options')}
              hitSlop={12}
            >
              <Ionicons name="ellipsis-horizontal-circle-outline" size={26} color={theme.primary} />
            </Pressable>
          ),
        }}
      />
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={[styles.name, { color: theme.text }]}>{routine.name}</Text>
        {routine.notes ? <Text style={{ color: theme.textMuted, fontSize: 15 }}>{routine.notes}</Text> : null}

        {exercises.length === 0 ? <EmptyState icon="clipboard-outline" message={t('routines.empty')} /> : null}

        {exercises.map(({ routineExercise, exercise, sets }) => {
          const labels = setLabels(sets);
          return (
            <View key={routineExercise.id} style={[styles.card, { backgroundColor: theme.surface }]}>
              <Pressable onPress={() => router.push(`/exercise/${exercise.id}`)} accessibilityRole="link">
                <Text style={[styles.exerciseName, { color: theme.primary }]}>{displayName(exercise)}</Text>
              </Pressable>
              {sets.map((s, i) => {
                const hasTarget = s.targetWeight != null || s.targetReps != null || s.targetDurationSeconds != null;
                return (
                  <View key={s.id} style={styles.setRow}>
                    <Text style={[styles.setLabel, { color: theme.textMuted }]}>{labels[i]}</Text>
                    <Text style={[styles.setText, { color: hasTarget ? theme.text : theme.textMuted }]}>
                      {hasTarget
                        ? formatSetSummary(
                            {
                              weight: s.targetWeight,
                              reps: s.targetReps,
                              durationSeconds: s.targetDurationSeconds,
                              rpe: null,
                            },
                            exercise.logType,
                            unit,
                            i18n.language,
                          )
                        : t('routines.noTarget')}
                    </Text>
                  </View>
                );
              })}
            </View>
          );
        })}
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.md, borderTopColor: theme.border }]}>
        <Button title={t('routines.start')} onPress={() => startRoutine(routine.id)} disabled={!exercises.length} />
      </View>

      <ActionSheet
        visible={menuOpen}
        onClose={() => setMenuOpen(false)}
        options={[
          { label: t('routines.edit'), onPress: () => router.push(`/routine/${routine.id}/edit`) },
          { label: t('routines.delete'), destructive: true, onPress: confirmDelete },
        ]}
      />
    </>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xl * 2 },
  name: { fontSize: 26, fontWeight: '800' },
  card: { borderRadius: radius.lg, padding: spacing.lg, gap: spacing.sm },
  exerciseName: { fontSize: 17, fontWeight: '700' },
  setRow: { flexDirection: 'row', gap: spacing.md },
  setLabel: { width: 24, fontSize: 15, fontWeight: '700', textAlign: 'center' },
  setText: { fontSize: 15, fontVariant: ['tabular-nums'] },
  footer: { paddingHorizontal: spacing.lg, paddingTop: spacing.md, borderTopWidth: StyleSheet.hairlineWidth },
});
