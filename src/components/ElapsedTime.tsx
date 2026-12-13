import { Text, type TextStyle, type StyleProp } from 'react-native';

import { useNow } from '@/hooks/useNow';
import { formatDuration } from '@/lib/duration';

/** Cronómetro desde `startedAt`. Se calcula con el reloj, no acumulando ticks. */
export function ElapsedTime({ startedAt, style }: { startedAt: number; style?: StyleProp<TextStyle> }) {
  const now = useNow(1000);
  return (
    <Text style={[{ fontVariant: ['tabular-nums'] }, style]}>
      {formatDuration((now - startedAt) / 1000)}
    </Text>
  );
}
