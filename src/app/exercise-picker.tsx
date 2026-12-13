import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { EmptyState } from '@/components/EmptyState';
import { db } from '@/db/client';
import { addExercisesToRoutine } from '@/db/repositories/routines';
import { addExercisesToWorkout } from '@/db/repositories/workouts';
import { MUSCLE_GROUPS, type Exercise, type MuscleGroup } from '@/db/schema';
import { toggleInList, useExerciseLibrary } from '@/hooks/useExerciseLibrary';
import { radius, spacing, useTheme } from '@/theme';

/**
 * Selector de ejercicios (selección múltiple). Añade a una sesión
 * (?workoutId=…) o a una rutina (?routineId=…).
 */
export default function ExercisePickerScreen() {
  const { workoutId, routineId } = useLocalSearchParams<{ workoutId?: string; routineId?: string }>();
  const { t } = useTranslation();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');
  const [muscleGroups, setMuscleGroups] = useState<MuscleGroup[]>([]);
  // Orden de selección = orden en que se añaden a la sesión.
  const [selected, setSelected] = useState<string[]>([]);
  const { exercises, displayName } = useExerciseLibrary({ query, muscleGroups, equipment: [], archived: false });

  const confirm = () => {
    if (workoutId && selected.length) addExercisesToWorkout(db, workoutId, selected);
    if (routineId && selected.length) addExercisesToRoutine(db, routineId, selected);
    router.back();
  };

  const renderItem = useCallback(
    ({ item }: { item: Exercise }) => {
      const index = selected.indexOf(item.id);
      const isSelected = index >= 0;
      return (
        <Pressable
          onPress={() => setSelected((prev) => toggleInList(prev, item.id))}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: isSelected }}
          style={({ pressed }) => [
            styles.row,
            { backgroundColor: isSelected ? theme.primary + '1A' : pressed ? theme.surfaceAlt : theme.surface },
          ]}
        >
          <View style={styles.rowText}>
            <Text style={[styles.name, { color: theme.text }]} numberOfLines={2}>
              {displayName(item)}
            </Text>
            <Text style={[styles.meta, { color: theme.textMuted }]}>
              {t(`muscleGroups.${item.muscleGroup}`)} · {t(`equipment.${item.equipment}`)}
            </Text>
          </View>
          {isSelected ? (
            <View style={[styles.badge, { backgroundColor: theme.primary }]}>
              <Text style={styles.badgeText}>{index + 1}</Text>
            </View>
          ) : (
            <Ionicons name="ellipse-outline" size={24} color={theme.border} />
          )}
        </Pressable>
      );
    },
    [selected, displayName, t, theme],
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
      <View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          {MUSCLE_GROUPS.map((m) => (
            <Chip
              key={m}
              label={t(`muscleGroups.${m}`)}
              selected={muscleGroups.includes(m)}
              onPress={() => setMuscleGroups((prev) => toggleInList(prev, m))}
            />
          ))}
        </ScrollView>
      </View>

      <FlatList
        data={exercises}
        keyExtractor={(e) => e.id}
        renderItem={renderItem}
        extraData={selected}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        ItemSeparatorComponent={() => <View style={[styles.separator, { backgroundColor: theme.border }]} />}
        ListEmptyComponent={<EmptyState icon="search-outline" message={t('exercises.empty')} />}
      />

      <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.md, borderTopColor: theme.border }]}>
        <Button
          title={selected.length ? t('picker.add', { count: selected.length }) : t('picker.selectHint')}
          onPress={confirm}
          disabled={!selected.length}
        />
      </View>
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
  chips: { gap: spacing.sm, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md, paddingHorizontal: spacing.lg },
  rowText: { flex: 1, gap: 2 },
  name: { fontSize: 16, fontWeight: '500' },
  meta: { fontSize: 13 },
  badge: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  badgeText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  separator: { height: StyleSheet.hairlineWidth, marginLeft: spacing.lg },
  footer: { paddingHorizontal: spacing.lg, paddingTop: spacing.md, borderTopWidth: StyleSheet.hairlineWidth },
});
