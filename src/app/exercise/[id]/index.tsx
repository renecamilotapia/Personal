import { Ionicons } from '@expo/vector-icons';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { ExerciseHistoryList } from '@/components/ExerciseHistoryList';
import { ExerciseProgressView } from '@/components/ExerciseProgressView';
import { ExerciseRecordsView } from '@/components/ExerciseRecordsView';
import { db } from '@/db/client';
import { archiveExercise, getExerciseQuery, unarchiveExercise } from '@/db/repositories/exercises';
import { useExerciseName } from '@/lib/exerciseName';
import { radius, spacing, useTheme } from '@/theme';

const SECTIONS = ['summary', 'history', 'records', 'chart'] as const;
type Section = (typeof SECTIONS)[number];

export default function ExerciseDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const theme = useTheme();
  const displayName = useExerciseName();
  const [section, setSection] = useState<Section>('summary');

  const { data, updatedAt } = useLiveQuery(getExerciseQuery(db, id), [id]);
  const exercise = data[0];

  if (!exercise) {
    // updatedAt es undefined mientras carga la primera vez.
    return updatedAt ? (
      <EmptyState icon="alert-circle-outline" message={t('exerciseDetail.notFound')} />
    ) : null;
  }

  const name = displayName(exercise);

  const confirmArchive = () =>
    Alert.alert(t('exerciseDetail.archiveTitle'), t('exerciseDetail.archiveMessage'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.archive'),
        style: 'destructive',
        onPress: () => {
          archiveExercise(db, exercise.id);
          router.back();
        },
      },
    ]);

  return (
    <>
      <Stack.Screen
        options={{
          title: name,
          headerRight: () => (
            <Pressable
              onPress={() => router.push(`/exercise/${exercise.id}/edit`)}
              accessibilityRole="button"
              accessibilityLabel={t('common.edit')}
              hitSlop={12}
            >
              <Ionicons name="create-outline" size={24} color={theme.primary} />
            </Pressable>
          ),
        }}
      />
      <View style={[styles.segments, { backgroundColor: theme.surfaceAlt }]} accessibilityRole="tablist">
        {SECTIONS.map((s) => {
          const active = s === section;
          return (
            <Pressable
              key={s}
              onPress={() => setSection(s)}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              style={[styles.segment, active && { backgroundColor: theme.surface }]}
            >
              <Text style={[styles.segmentText, { color: active ? theme.text : theme.textMuted }]}>
                {t(`exerciseDetail.${s}`)}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {section === 'summary' ? (
        <ScrollView contentContainerStyle={styles.content}>
          <View style={[styles.card, { backgroundColor: theme.surface }]}>
            <InfoRow label={t('exerciseDetail.muscleGroup')} value={t(`muscleGroups.${exercise.muscleGroup}`)} />
            <InfoRow label={t('exerciseDetail.equipment')} value={t(`equipment.${exercise.equipment}`)} />
            <InfoRow label={t('exerciseDetail.logType')} value={t(`logTypes.${exercise.logType}`)} />
          </View>

          <View style={[styles.card, { backgroundColor: theme.surface }]}>
            <Text style={[styles.cardTitle, { color: theme.textMuted }]}>{t('common.notes')}</Text>
            <Text style={{ color: exercise.notes ? theme.text : theme.textMuted, fontSize: 15 }}>
              {exercise.notes ?? t('exerciseDetail.noNotes')}
            </Text>
          </View>

          {exercise.archivedAt ? (
            <Button title={t('common.unarchive')} onPress={() => unarchiveExercise(db, exercise.id)} variant="secondary" />
          ) : (
            <Button title={t('common.archive')} onPress={confirmArchive} variant="danger" />
          )}
        </ScrollView>
      ) : section === 'history' ? (
        <ExerciseHistoryList exercise={exercise} />
      ) : section === 'records' ? (
        <ExerciseRecordsView exercise={exercise} />
      ) : (
        <ExerciseProgressView exercise={exercise} />
      )}
    </>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  const theme = useTheme();
  return (
    <View style={styles.infoRow}>
      <Text style={{ color: theme.textMuted, fontSize: 15 }}>{label}</Text>
      <Text style={{ color: theme.text, fontSize: 15, fontWeight: '500' }}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  segments: {
    flexDirection: 'row',
    margin: spacing.lg,
    marginBottom: 0,
    padding: 3,
    borderRadius: radius.md,
  },
  segment: { flex: 1, paddingVertical: spacing.sm, alignItems: 'center', borderRadius: radius.sm },
  segmentText: { fontSize: 14, fontWeight: '600' },
  content: { padding: spacing.lg, gap: spacing.lg },
  card: { borderRadius: radius.lg, padding: spacing.lg, gap: spacing.md },
  cardTitle: { fontSize: 13, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.5 },
  infoRow: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md },
});
