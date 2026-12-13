import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { EmptyState } from '@/components/EmptyState';

// Fase 4.
export default function HistoryScreen() {
  const { t } = useTranslation();
  return (
    <View style={{ flex: 1, justifyContent: 'center' }}>
      <EmptyState icon="time-outline" message={t('history.empty')} />
    </View>
  );
}
