import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

export const REST_CHANNEL_ID = 'rest-timer';

let configured = false;
let permission: 'granted' | 'denied' | 'unknown' = 'unknown';

/**
 * Se llama una vez al arrancar. Con la app abierta no mostramos el banner:
 * el aviso es la vibración y la barra del temporizador.
 */
export function configureNotifications(): void {
  if (configured) return;
  configured = true;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: false,
      shouldShowList: false,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
  if (Platform.OS === 'android') {
    void Notifications.setNotificationChannelAsync(REST_CHANNEL_ID, {
      name: 'Rest timer',
      // eslint-disable-next-line import/namespace -- existe (tsc lo valida); el plugin no sigue el re-export
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 300, 150, 300],
      enableVibrate: true,
    });
  }
}

/** Pide permiso la primera vez que hace falta. Si se deniega, el temporizador sigue funcionando dentro de la app. */
async function ensurePermission(): Promise<boolean> {
  if (permission !== 'unknown') return permission === 'granted';
  const current = await Notifications.getPermissionsAsync();
  let granted = current.granted;
  if (!granted && current.canAskAgain) granted = (await Notifications.requestPermissionsAsync()).granted;
  permission = granted ? 'granted' : 'denied';
  return granted;
}

/** Programa el aviso de fin de descanso. Devuelve su id, o null si no hay permiso. */
export async function scheduleRestEnd(endAt: number, title: string, body: string): Promise<string | null> {
  try {
    if (!(await ensurePermission())) return null;
    return await Notifications.scheduleNotificationAsync({
      content: { title, body, sound: true },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: endAt, channelId: REST_CHANNEL_ID },
    });
  } catch (e) {
    console.warn('No se pudo programar la notificación de descanso', e);
    return null;
  }
}

export async function cancelScheduled(id: string | null): Promise<void> {
  if (!id) return;
  try {
    await Notifications.cancelScheduledNotificationAsync(id);
  } catch {
    // Ya entregada o inexistente: nada que hacer.
  }
}
