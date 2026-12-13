import { Ionicons } from '@expo/vector-icons';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { router, useNavigation } from 'expo-router';
import { useCallback, useLayoutEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { Chip } from '@/components/Chip';
import { EmptyState } from '@/components/EmptyState';
import { ExerciseRow } from '@/components/ExerciseRow';
import { db } from '@/db/client';
import { listExercisesQuery } from '@/db/repositories/exercises';
import { EQUIPMENT, MUSCLE_GROUPS, type Equipment, type Exercise, type MuscleGroup } from '@/db/schema';
import { useExerciseName } from '@/lib/exerciseName';
import { filterExercises, sortByDisplayName } from '@/lib/search';
import { radius, spacing, useTheme } from '@/theme';

function toggle<T>(list: readonly T[], value: T): T[] {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
}

export default function ExercisesScreen() {
  const { t, i18n } = useTranslation();
  const theme = useTheme();
  const navigation = useNavigation();
  const displayName = useExerciseName();

  const [query, setQuery] = useState('');
  const [muscleGroups, setMuscleGroups] = useState<MuscleGroup[]>([]);
  const [equipment, setEquipment] = useState<Equipment[]>([]);
  const [showArchived, setShowArchived] = useState(false);

  const { data } = useLiveQuery(listExercisesQuery(db, { includeArchived: true }));

  const visible = useMemo(() => {
    const pool = data.filter((e) => (showArchived ? e.archivedAt != null : e.archivedAt == null));
    const filtered = filterExercises(pool, { query, muscleGroups, equipment }, displayName);
    return sortByDisplayName(filtered, displayName, i18n.language);
  }, [data, showArchived, query, muscleGroups, equipment, displayName, i18n.language]);

  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <Pressable
          onPress={() => router.push('/exercise/new')}
          accessibilityRole="button"
          accessibilityLabel={t('exercises.new')}
          hitSlop={12}
          style={{ paddingHorizontal: spacing.lg }}
        >
          <Ionicons name="add" size={28} color={theme.primary} />
        </Pressable>
      ),
    });
  }, [navigation, t, theme.primary]);

  const openExercise = useCallback((id: string) => router.push(`/exercise/${id}`), []);
  const renderItem = useCallback(
    ({ item }: { item: Exercise }) => (
      <ExerciseRow exercise={item} displayName={displayName(item)} onPress={openExercise} />
    ),
    [displayName, openExercise],
  );

  return (
    <View style={styles.container}>
      <View style={[styles.searchBox, { backgroundColor: theme.surfaceAlt }]}>
        <Ionicons name="search" size={18} color={theme.textMuted} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder={t('exercises.searchPlaceholder')}
          placeholderTextColor={theme.textMuted}
          style={[styles.searchInput, { color: theme.text }]}
          autoCorrect={false}
          clearButtonMode="while-editing"
          accessibilityLabel={t('common.search')}
        />
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {MUSCLE_GROUPS.map((m) => (
          <Chip
            key={m}
            label={t(`muscleGroups.${m}`)}
            selected={muscleGroups.includes(m)}
            onPress={() => setMuscleGroups((prev) => toggle(prev, m))}
          />
        ))}
      </ScrollView>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        <Chip
          label={t('exercises.showArchived')}
          selected={showArchived}
          onPress={() => setShowArchived((v) => !v)}
        />
        {EQUIPMENT.map((e) => (
          <Chip
            key={e}
            label={t(`equipment.${e}`)}
            selected={equipment.includes(e)}
            onPress={() => setEquipment((prev) => toggle(prev, e))}
          />
        ))}
      </ScrollView>

      <Text style={[styles.count, { color: theme.textMuted }]}>
        {t('exercises.count', { count: visible.length })}
      </Text>

      <FlatList
        data={visible}
        keyExtractor={(e) => e.id}
        renderItem={renderItem}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        ItemSeparatorComponent={() => (
          <View style={[styles.separator, { backgroundColor: theme.border }]} />
        )}
        ListEmptyComponent={<EmptyState icon="search-outline" message={t('exercises.empty')} />}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginHorizontal: spacing.lg,
    marginTop: spacing.md,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
  },
  searchInput: { flex: 1, paddingVertical: spacing.sm + 2, fontSize: 16 },
  chips: { gap: spacing.sm, paddingHorizontal: spacing.lg, paddingTop: spacing.sm },
  count: { fontSize: 13, paddingHorizontal: spacing.lg, paddingTop: spacing.md, paddingBottom: spacing.xs },
  separator: { height: StyleSheet.hairlineWidth, marginLeft: spacing.lg },
});
