import { Modal, Pressable, StyleSheet, Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { radius, spacing, useTheme } from '@/theme';

export interface ActionSheetOption {
  label: string;
  onPress: () => void;
  destructive?: boolean;
  selected?: boolean;
}

interface Props {
  visible: boolean;
  title?: string;
  options: readonly ActionSheetOption[];
  onClose: () => void;
}

/**
 * Menú inferior multiplataforma. Existe porque Alert en Android solo admite
 * 3 botones.
 */
export function ActionSheet({ visible, title, options, onClose }: Props) {
  const theme = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel={t('common.cancel')}>
        <Pressable
          style={[styles.sheet, { backgroundColor: theme.surface, paddingBottom: insets.bottom + spacing.sm }]}
          onPress={() => {}}
        >
          {title ? <Text style={[styles.title, { color: theme.textMuted }]}>{title}</Text> : null}
          {options.map((opt) => (
            <Pressable
              key={opt.label}
              accessibilityRole="button"
              accessibilityState={{ selected: opt.selected }}
              onPress={() => {
                onClose();
                opt.onPress();
              }}
              style={({ pressed }) => [styles.option, pressed && { backgroundColor: theme.surfaceAlt }]}
            >
              <Text
                style={[
                  styles.optionText,
                  { color: opt.destructive ? theme.danger : theme.text },
                  opt.selected && { fontWeight: '700', color: theme.primary },
                ]}
              >
                {opt.selected ? '✓  ' : ''}
                {opt.label}
              </Text>
            </Pressable>
          ))}
          <Pressable
            onPress={onClose}
            accessibilityRole="button"
            style={({ pressed }) => [styles.option, styles.cancel, pressed && { backgroundColor: theme.surfaceAlt }]}
          >
            <Text style={[styles.optionText, { color: theme.textMuted, fontWeight: '600' }]}>{t('common.cancel')}</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.4)' },
  sheet: { borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, paddingTop: spacing.sm },
  title: { fontSize: 13, textAlign: 'center', paddingVertical: spacing.sm, fontWeight: '600' },
  option: { paddingVertical: spacing.md + 2, paddingHorizontal: spacing.xl },
  optionText: { fontSize: 17, textAlign: 'center' },
  cancel: { marginTop: spacing.xs },
});
