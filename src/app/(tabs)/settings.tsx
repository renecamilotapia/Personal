import Constants from 'expo-constants';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, Text } from 'react-native';

import { OptionGroup } from '@/components/OptionGroup';
import { SUPPORTED_LANGUAGES, type LanguagePreference } from '@/i18n';
import type { WeightUnit } from '@/lib/units';
import { useSettings } from '@/stores/settings';
import { spacing, useTheme } from '@/theme';

const UNITS: readonly WeightUnit[] = ['kg', 'lb'];
const LANGUAGE_OPTIONS: readonly LanguagePreference[] = ['system', ...SUPPORTED_LANGUAGES];

export default function SettingsScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  const { weightUnit, setWeightUnit, language, setLanguage } = useSettings();

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <OptionGroup
        label={t('settings.units')}
        options={UNITS}
        value={weightUnit}
        onChange={setWeightUnit}
        getLabel={(u) => u}
      />
      <Text style={[styles.hint, { color: theme.textMuted }]}>{t('settings.unitsHint')}</Text>

      <OptionGroup
        label={t('settings.language')}
        options={LANGUAGE_OPTIONS}
        value={language}
        onChange={setLanguage}
        getLabel={(l) => (l === 'system' ? t('settings.languageSystem') : t(`languages.${l}`))}
      />

      <Text style={[styles.version, { color: theme.textMuted }]}>
        {t('settings.version', { version: Constants.expoConfig?.version ?? '—' })}
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.lg },
  hint: { fontSize: 13, marginTop: -spacing.sm },
  version: { fontSize: 12, textAlign: 'center', marginTop: spacing.xl },
});
