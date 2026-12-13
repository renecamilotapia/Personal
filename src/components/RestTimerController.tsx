import * as Haptics from 'expo-haptics';
import { useEffect } from 'react';
import { AppState } from 'react-native';

import { useRestTimer } from '@/stores/restTimer';

/**
 * Sin interfaz. Vive en el layout raíz y termina el descanso a su hora: vibra
 * si la app está abierta. Si estaba en segundo plano ya avisó la notificación,
 * así que al volver solo se limpia el estado, sin vibrar tarde.
 */
export function RestTimerController() {
  const endAt = useRestTimer((s) => s.timer?.endAt ?? null);

  useEffect(() => {
    if (endAt == null) return;
    const fire = () => {
      const late = Date.now() - endAt > 2000;
      if (!late && AppState.currentState === 'active') {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
      useRestTimer.getState().expire();
    };
    const id = setTimeout(fire, Math.max(0, endAt - Date.now()));
    // Los timers JS se pausan en segundo plano: al volver, comprobamos.
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active' && Date.now() >= endAt) fire();
    });
    return () => {
      clearTimeout(id);
      sub.remove();
    };
  }, [endAt]);

  return null;
}
