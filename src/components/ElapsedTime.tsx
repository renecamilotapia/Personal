import { useEffect, useState } from 'react';
import { Text, type TextStyle, type StyleProp } from 'react-native';

import { formatDuration } from '@/lib/duration';

/** Cronómetro desde `startedAt`. Se calcula con el reloj, no acumulando ticks. */
export function ElapsedTime({ startedAt, style }: { startedAt: number; style?: StyleProp<TextStyle> }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  return (
    <Text style={[{ fontVariant: ['tabular-nums'] }, style]}>
      {formatDuration((now - startedAt) / 1000)}
    </Text>
  );
}
