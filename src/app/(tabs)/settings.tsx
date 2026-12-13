import Constants from 'expo-constants';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { OptionGroup } from '@/components/OptionGroup';
import { db } from '@/db/client';
import { buildCsvExport, buildJsonExport, countFinishedWorkouts } from '@/db/repositories/export';
import { applyImport, ImportError, parseBackup, previewImport } from '@/db/repositories/import';
import { SUPPORTED_LANGUAGES, type LanguagePreference } from '@/i18n';
import { formatDuration } from '@/lib/duration';
import { useExerciseName } from '@/lib/exerciseName';
import { REST_PRESETS } from '@/lib/restTimer';
import { pickTextFile, shareExport, type ExportKind } from '@/lib/shareExport';
import type { WeightUnit } from '@/lib/units';
import { useSettings } from '@/stores/settings';
import { spacing, useTheme } from '@/theme';

const UNITS: readonly WeightUnit[] = ['kg', 'lb'];
const LANGUAGE_OPTIONS: readonly LanguagePreference[] = ['system', ...SUPPORTED_LANGUAGES];

export default function SettingsScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  const { weightUnit, setWeightUnit, language, setLanguage, defaultRestSeconds, setDefaultRestSeconds } =
    useSettings();
  const displayName = useExerciseName();
  const [busy, setBusy] = useState<ExportKind | 'import' | null>(null);

  const runExport = async (kind: ExportKind) => {
    if (kind === 'csv' && countFinishedWorkouts(db) === 0) {
      Alert.alert(t('settings.exportNothing'));
      return;
    }
    setBusy(kind);
    try {
      const content =
        kind === 'json'
          ? JSON.stringify(buildJsonExport(db, displayName), null, 2)
          : buildCsvExport(db, displayName);
      const shared = await shareExport(kind, content, t(kind === 'json' ? 'settings.exportJson' : 'settings.exportCsv'));
      if (!shared) Alert.alert(t('settings.shareUnavailable'));
    } catch (e) {
      console.warn('Export failed', e);
      Alert.alert(t('settings.exportFailed'));
    } finally {
      setBusy(null);
    }
  };

  const runImport = async () => {
    setBusy('import');
    try {
      const text = await pickTextFile();
      if (text == null) return;
      const backup = parseBackup(text);
      const preview = previewImport(db, backup);
      const skipped = preview.skippedWorkouts + preview.skippedRoutines;
      if (preview.workouts + preview.routines + preview.exercises === 0) {
        Alert.alert(t('settings.importNothing'));
        return;
      }
      const message = [
        t('settings.importConfirmMessage', { ...preview }),
        ...(skipped ? [t('settings.importSkipped', { count: skipped })] : []),
      ].join('\n\n');
      Alert.alert(t('settings.importConfirmTitle'), message, [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('settings.importAction'),
          onPress: () => {
            try {
              applyImport(db, backup);
              Alert.alert(t('settings.importDone'));
            } catch (e) {
              console.warn('Import failed', e);
              Alert.alert(t('settings.importErrors.failed'));
            }
          },
        },
      ]);
    } catch (e) {
      if (!(e instanceof ImportError)) console.warn('Import failed', e);
      Alert.alert(t(`settings.importErrors.${e instanceof ImportError ? e.code : 'failed'}`));
    } finally {
      setBusy(null);
    }
  };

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
        label={t('settings.defaultRest')}
        options={REST_PRESETS.map(String)}
        value={String(defaultRestSeconds)}
        onChange={(v) => setDefaultRestSeconds(Number(v))}
        getLabel={(v) => (v === '0' ? t('settings.restOff') : formatDuration(Number(v)))}
      />
      <Text style={[styles.hint, { color: theme.textMuted }]}>{t('settings.defaultRestHint')}</Text>

      <OptionGroup
        label={t('settings.language')}
        options={LANGUAGE_OPTIONS}
        value={language}
        onChange={setLanguage}
        getLabel={(l) => (l === 'system' ? t('settings.languageSystem') : t(`languages.${l}`))}
      />

      <View style={styles.section}>
        <Text style={[styles.sectionLabel, { color: theme.textMuted }]}>{t('settings.data')}</Text>
        <Button
          title={t('settings.exportJson')}
          variant="secondary"
          disabled={busy != null}
          onPress={() => void runExport('json')}
        />
        <Text style={[styles.hint, styles.hintAfterButton, { color: theme.textMuted }]}>
          {t('settings.exportJsonHint')}
        </Text>
        <Button
          title={t('settings.exportCsv')}
          variant="secondary"
          disabled={busy != null}
          onPress={() => void runExport('csv')}
        />
        <Text style={[styles.hint, styles.hintAfterButton, { color: theme.textMuted }]}>
          {t('settings.exportCsvHint')}
        </Text>
        <Button
          title={t('settings.importJson')}
          variant="secondary"
          disabled={busy != null}
          onPress={() => void runImport()}
        />
        <Text style={[styles.hint, styles.hintAfterButton, { color: theme.textMuted }]}>
          {t('settings.importJsonHint')}
        </Text>
      </View>

      <Text style={[styles.version, { color: theme.textMuted }]}>
        {t('settings.version', { version: Constants.expoConfig?.version ?? '—' })}
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.lg },
  hint: { fontSize: 13, marginTop: -spacing.sm },
  section: { gap: spacing.sm },
  sectionLabel: { fontSize: 13, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.5 },
  hintAfterButton: { marginTop: 0, marginBottom: spacing.sm },
  version: { fontSize: 12, textAlign: 'center', marginTop: spacing.xl },
});
