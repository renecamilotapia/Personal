import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useTranslation } from 'react-i18next';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { formatTime, formatWorkoutDate } from '@/lib/format';
import { radius, spacing, useTheme } from '@/theme';

interface Props {
  label: string;
  value: number;
  onChange: (ts: number) => void;
  maximumDate?: Date;
}

/**
 * Fecha + hora. iOS: selector compacto nativo. Android: botón que abre el
 * diálogo de fecha y, al aceptar, el de hora.
 */
export function DateTimeField({ label, value, onChange, maximumDate }: Props) {
  const theme = useTheme();
  const { i18n } = useTranslation();
  const date = new Date(value);

  const openAndroid = () => {
    DateTimePickerAndroid.open({
      mode: 'date',
      value: date,
      maximumDate,
      onValueChange: (_e, picked) => {
        DateTimePickerAndroid.open({
          mode: 'time',
          value: picked,
          is24Hour: true,
          onValueChange: (_e2, withTime) => onChange(withTime.getTime()),
        });
      },
    });
  };

  return (
    <View style={styles.container}>
      <Text style={[styles.label, { color: theme.textMuted }]}>{label}</Text>
      {Platform.OS === 'ios' ? (
        <DateTimePicker
          value={date}
          mode="datetime"
          display="compact"
          maximumDate={maximumDate}
          locale={i18n.language}
          onValueChange={(_e, picked) => onChange(picked.getTime())}
          style={styles.ios}
        />
      ) : (
        <Pressable
          onPress={openAndroid}
          accessibilityRole="button"
          accessibilityLabel={label}
          style={[styles.button, { backgroundColor: theme.surface, borderColor: theme.border }]}
        >
          <Text style={{ color: theme.text, fontSize: 16 }}>
            {formatWorkoutDate(value, i18n.language)} · {formatTime(value, i18n.language)}
          </Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.sm },
  label: { fontSize: 13, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.5 },
  ios: { alignSelf: 'flex-start' },
  button: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.md, padding: spacing.md },
});
