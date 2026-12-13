import { create } from 'zustand';

import { getSetting, setSetting } from '@/db/repositories/settings';
import type { AppDb } from '@/db/types';
import i18n from '@/i18n';
import { cancelScheduled, scheduleRestEnd } from '@/lib/notifications';
import {
  adjustTimer,
  parseStoredTimer,
  serializeTimer,
  startTimer,
  type RestTimerState,
} from '@/lib/restTimer';

const STORAGE_KEY = 'rest_timer';
const NOTIFICATION_KEY = 'rest_timer_notification';

interface RestTimerStore {
  db: AppDb | null;
  timer: RestTimerState | null;
  notificationId: string | null;
  hydrate: (db: AppDb) => void;
  start: (seconds: number) => void;
  adjust: (deltaSeconds: number) => void;
  /** Saltar o detener (también al terminar/cancelar la sesión). */
  stop: () => void;
  /** Lo llama RestTimerController cuando llega a cero. */
  expire: () => void;
}

/**
 * Cada cambio de temporizador incrementa la generación. Programar una
 * notificación es asíncrono: si al terminar ya hay otro temporizador, la
 * notificación recién creada está obsoleta y se cancela.
 */
let generation = 0;

export const useRestTimer = create<RestTimerStore>((set, get) => {
  /** Guarda el estado (sobrevive a cerrar la app) y reprograma el aviso. */
  const apply = (timer: RestTimerState | null) => {
    const { db, notificationId } = get();
    const gen = ++generation;
    void cancelScheduled(notificationId);
    set({ timer, notificationId: null });
    if (db) {
      setSetting(db, STORAGE_KEY, serializeTimer(timer));
      setSetting(db, NOTIFICATION_KEY, '');
    }
    if (!timer) return;
    void scheduleRestEnd(timer.endAt, i18n.t('rest.notificationTitle'), i18n.t('rest.notificationBody')).then(
      (id) => {
        if (gen !== generation) {
          void cancelScheduled(id);
          return;
        }
        set({ notificationId: id });
        const current = get().db;
        if (current && id) setSetting(current, NOTIFICATION_KEY, id);
      },
    );
  };

  return {
    db: null,
    timer: null,
    notificationId: null,

    hydrate: (db) => {
      const timer = parseStoredTimer(getSetting(db, STORAGE_KEY), Date.now());
      const notificationId = getSetting(db, NOTIFICATION_KEY) || null;
      set({ db, timer, notificationId: timer ? notificationId : null });
      if (!timer) {
        setSetting(db, STORAGE_KEY, '');
        setSetting(db, NOTIFICATION_KEY, '');
      }
    },

    start: (seconds) => apply(startTimer(seconds, Date.now())),

    adjust: (delta) => {
      const { timer } = get();
      if (timer) apply(adjustTimer(timer, delta, Date.now()));
    },

    stop: () => {
      if (get().timer || get().notificationId) apply(null);
    },

    expire: () => {
      // La notificación ya se ha entregado (o se entrega ahora): no se cancela.
      generation++;
      set({ timer: null, notificationId: null });
      const { db } = get();
      if (db) {
        setSetting(db, STORAGE_KEY, '');
        setSetting(db, NOTIFICATION_KEY, '');
      }
    },
  };
});
