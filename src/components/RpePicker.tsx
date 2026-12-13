import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { RPE_VALUES } from '@/lib/workoutStats';
import { radius, spacing, useTheme } from '@/theme';

import { Chip } from './Chip';

interface Props {
  visible: boolean;
  value: number | null;
  onSelect: (rpe: number | null) => void;
  onClose: () => void;
}

export function RpePicker({ visible, value, onSelect, onClose }: Props) {
  const theme = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const pick = (v: number | null) => {
    onSelect(v);
    onClose();
  };
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable
          style={[styles.sheet, { backgroundColor: theme.surface, paddingBottom: insets.bottom + spacing.lg }]}
          onPress={() => {}}
        >
          <Text style={[styles.title, { color: theme.text }]}>{t('workout.rpeTitle')}</Text>
          <Text style={[styles.hint, { color: theme.textMuted }]}>{t('workout.rpeHint')}</Text>
          <View style={styles.grid}>
            {RPE_VALUES.map((v) => (
              <Chip key={v} label={String(v)} selected={v === value} onPress={() => pick(v)} />
            ))}
          </View>
          <Chip label={t('workout.rpeClear')} selected={value == null} onPress={() => pick(null)} />
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.4)' },
  sheet: {
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.md,
    alignItems: 'center',
  },
  title: { fontSize: 18, fontWeight: '700' },
  hint: { fontSize: 13, textAlign: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, justifyContent: 'center' },
});
